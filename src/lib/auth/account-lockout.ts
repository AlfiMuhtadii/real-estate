import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api/response";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export const DASHBOARD_ACCOUNT_LOCKOUT_BACKEND_ENV = "DASHBOARD_ACCOUNT_LOCKOUT_BACKEND";
export const DASHBOARD_ACCOUNT_LOCKOUT_MAX_FAILURES = 5;

const lockoutPolicy = {
  maxFailures: DASHBOARD_ACCOUNT_LOCKOUT_MAX_FAILURES,
  windowMs: 15 * 60_000,
  lockoutMs: 15 * 60_000,
} as const;

const productionBackends = new Set(["database", "identity_provider", "edge"]);
const accountBuckets = new Map<string, { count: number; resetAt: number; lockedUntil: number | null }>();

type DashboardAccountLockoutBackend = "memory" | "database" | "identity_provider" | "edge";

export type DashboardAccountLockoutConfig = {
  backend: DashboardAccountLockoutBackend;
  durable: boolean;
};

export type DashboardAuthAttemptContext = {
  identifierHash?: string | null;
  route?: string | null;
  requestId?: string | null;
  userAgentHash?: string | null;
  tenantSlug?: string | null;
  userId?: string | null;
  tenantId?: string | null;
  failureReason?: string | null;
};

export type DashboardAccountLockoutOptions = {
  client?: PrismaClientLike;
  context?: DashboardAuthAttemptContext;
  now?: Date | number | undefined;
};

function authConfigError() {
  return new ApiError("INTERNAL_ERROR", "Dashboard auth configuration is invalid.", 500);
}

function hashValue(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function toDate(now: Date | number = Date.now()) {
  return now instanceof Date ? now : new Date(now);
}

function toMillis(now: Date | number = Date.now()) {
  return now instanceof Date ? now.getTime() : now;
}

function normalizeAccountKey(email: string) {
  return email.trim().toLowerCase();
}

export function hashDashboardAuthEmail(email: string) {
  return hashValue(normalizeAccountKey(email));
}

function lockedError(lockedUntil: number, now: number) {
  return new ApiError("RATE_LIMITED", "Dashboard account is temporarily locked.", 429, {
    retryAfterMs: Math.max(0, lockedUntil - now),
  });
}

function lockedErrorFromDate(lockedUntil: Date, now: Date) {
  return lockedError(lockedUntil.getTime(), now.getTime());
}

function attemptContextDefaults(context: DashboardAuthAttemptContext | undefined) {
  return {
    identifierHash: context?.identifierHash ?? hashValue("unknown-dashboard-login-client"),
    route: (context?.route ?? "/api/dashboard/auth/session").slice(0, 160),
    requestId: context?.requestId?.slice(0, 128) ?? null,
    userAgentHash: context?.userAgentHash ?? null,
    tenantSlug: context?.tenantSlug?.slice(0, 120) ?? null,
    userId: context?.userId ?? null,
    tenantId: context?.tenantId ?? null,
    failureReason: context?.failureReason?.slice(0, 80) ?? null,
  };
}

export function validateDashboardAccountLockoutConfig(
  env: NodeJS.ProcessEnv = process.env,
): DashboardAccountLockoutConfig {
  if (env.NODE_ENV !== "production") {
    return {
      backend: "memory",
      durable: false,
    };
  }

  const backend = env[DASHBOARD_ACCOUNT_LOCKOUT_BACKEND_ENV]?.trim().toLowerCase();

  if (!backend || !productionBackends.has(backend)) {
    throw authConfigError();
  }

  return {
    backend: backend as DashboardAccountLockoutBackend,
    durable: backend === "database",
  };
}

function assertMemoryAccountNotLocked(email: string, nowMs: number) {
  const bucket = accountBuckets.get(normalizeAccountKey(email));

  if (!bucket) {
    return;
  }

  if (bucket.lockedUntil && bucket.lockedUntil > nowMs) {
    throw lockedError(bucket.lockedUntil, nowMs);
  }

  if (bucket.resetAt <= nowMs) {
    accountBuckets.delete(normalizeAccountKey(email));
  }
}

function recordMemoryFailedLogin(email: string, nowMs: number) {
  const key = normalizeAccountKey(email);
  const existing = accountBuckets.get(key);
  const bucket = existing && existing.resetAt > nowMs
    ? existing
    : { count: 0, resetAt: nowMs + lockoutPolicy.windowMs, lockedUntil: null };

  bucket.count += 1;

  if (bucket.count >= lockoutPolicy.maxFailures) {
    bucket.lockedUntil = nowMs + lockoutPolicy.lockoutMs;
  }

  accountBuckets.set(key, bucket);

  if (bucket.lockedUntil && bucket.lockedUntil > nowMs) {
    throw lockedError(bucket.lockedUntil, nowMs);
  }
}

function recordMemorySuccessfulLogin(email: string) {
  accountBuckets.delete(normalizeAccountKey(email));
}

async function createLoginAttempt(
  email: string,
  outcome: "SUCCESS" | "FAILED" | "LOCKED",
  client: PrismaClientLike,
  options: DashboardAccountLockoutOptions,
  lockedUntil: Date | null = null,
) {
  const context = attemptContextDefaults(options.context);

  await client.loginAttempt.create({
    data: {
      emailHash: hashDashboardAuthEmail(email),
      tenantSlug: context.tenantSlug,
      userId: context.userId,
      tenantId: context.tenantId,
      identifierHash: context.identifierHash,
      route: context.route,
      outcome,
      failureReason: outcome === "SUCCESS" ? null : context.failureReason ?? "invalid_credentials",
      requestId: context.requestId,
      userAgentHash: context.userAgentHash,
      lockedUntil,
      createdAt: toDate(options.now),
    },
  });
}

async function assertDatabaseAccountNotLocked(
  email: string,
  client: PrismaClientLike,
  options: DashboardAccountLockoutOptions,
) {
  const now = toDate(options.now);
  const emailHash = hashDashboardAuthEmail(email);
  const row = await client.accountLockout.findUnique({
    where: {
      emailHash,
    },
  });

  if (!row) {
    return;
  }

  if (row.lockedUntil && row.lockedUntil > now) {
    await createLoginAttempt(email, "LOCKED", client, {
      ...options,
      context: {
        ...options.context,
        failureReason: "account_locked",
      },
    }, row.lockedUntil);
    throw lockedErrorFromDate(row.lockedUntil, now);
  }

  if (row.windowStartedAt.getTime() + lockoutPolicy.windowMs <= now.getTime()) {
    await client.accountLockout.update({
      where: {
        emailHash,
      },
      data: {
        failureCount: 0,
        lockedUntil: null,
        windowStartedAt: now,
      },
    });
  }
}

async function recordDatabaseFailedLogin(
  email: string,
  client: PrismaClientLike,
  options: DashboardAccountLockoutOptions,
) {
  const now = toDate(options.now);
  const emailHash = hashDashboardAuthEmail(email);
  const existing = await client.accountLockout.findUnique({
    where: {
      emailHash,
    },
  });

  if (existing?.lockedUntil && existing.lockedUntil > now) {
    await createLoginAttempt(email, "LOCKED", client, {
      ...options,
      context: {
        ...options.context,
        failureReason: "account_locked",
      },
    }, existing.lockedUntil);
    throw lockedErrorFromDate(existing.lockedUntil, now);
  }

  const windowExpired = !existing || existing.windowStartedAt.getTime() + lockoutPolicy.windowMs <= now.getTime();
  const failureCount = windowExpired ? 1 : existing.failureCount + 1;
  const lockedUntil = failureCount >= lockoutPolicy.maxFailures
    ? new Date(now.getTime() + lockoutPolicy.lockoutMs)
    : null;

  await client.accountLockout.upsert({
    where: {
      emailHash,
    },
    create: {
      emailHash,
      failureCount,
      windowStartedAt: now,
      lockedUntil,
      lastFailedAt: now,
    },
    update: {
      failureCount,
      windowStartedAt: windowExpired ? now : existing.windowStartedAt,
      lockedUntil,
      lastFailedAt: now,
    },
  });

  await createLoginAttempt(email, lockedUntil ? "LOCKED" : "FAILED", client, options, lockedUntil);

  if (lockedUntil) {
    throw lockedErrorFromDate(lockedUntil, now);
  }
}

async function recordDatabaseSuccessfulLogin(
  email: string,
  client: PrismaClientLike,
  options: DashboardAccountLockoutOptions,
) {
  const now = toDate(options.now);
  const emailHash = hashDashboardAuthEmail(email);

  await client.accountLockout.upsert({
    where: {
      emailHash,
    },
    create: {
      emailHash,
      failureCount: 0,
      windowStartedAt: now,
      lockedUntil: null,
      lastSuccessAt: now,
    },
    update: {
      failureCount: 0,
      windowStartedAt: now,
      lockedUntil: null,
      lastSuccessAt: now,
    },
  });
  await createLoginAttempt(email, "SUCCESS", client, options);
}

export async function assertDashboardAccountNotLocked(
  email: string,
  options: DashboardAccountLockoutOptions = {},
) {
  const config = validateDashboardAccountLockoutConfig();

  if (config.backend === "database") {
    await assertDatabaseAccountNotLocked(email, options.client ?? prisma, options);
    return;
  }

  assertMemoryAccountNotLocked(email, toMillis(options.now));
}

export async function recordDashboardFailedLogin(
  email: string,
  options: DashboardAccountLockoutOptions = {},
) {
  const config = validateDashboardAccountLockoutConfig();

  if (config.backend === "database") {
    await recordDatabaseFailedLogin(email, options.client ?? prisma, options);
    return;
  }

  recordMemoryFailedLogin(email, toMillis(options.now));
}

export async function recordDashboardSuccessfulLogin(
  email: string,
  options: DashboardAccountLockoutOptions = {},
) {
  const config = validateDashboardAccountLockoutConfig();

  if (config.backend === "database") {
    await recordDatabaseSuccessfulLogin(email, options.client ?? prisma, options);
    return;
  }

  recordMemorySuccessfulLogin(email);
}

export function resetDashboardAccountLockoutForTests() {
  accountBuckets.clear();
}
