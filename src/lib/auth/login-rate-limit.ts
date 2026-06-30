import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api/response";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export const DASHBOARD_LOGIN_RATE_LIMIT_BACKEND_ENV = "DASHBOARD_LOGIN_RATE_LIMIT_BACKEND";
export const DASHBOARD_LOGIN_RATE_LIMIT_MAX = 20;

const loginRateLimit = {
  max: DASHBOARD_LOGIN_RATE_LIMIT_MAX,
  windowMs: 60_000,
} as const;

const productionBackends = new Set(["redis", "database", "edge"]);
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export type DashboardLoginRequestFingerprint = {
  scope: "dashboard_login";
  identifierHash: string;
  route: string;
  userAgentHash: string | null;
};

type DashboardLoginRateLimitBackend = "memory" | "database" | "redis" | "edge";

export type DashboardLoginRateLimitConfig = {
  backend: DashboardLoginRateLimitBackend;
  durable: boolean;
};

export type DashboardLoginRateLimitOptions = {
  client?: PrismaClientLike;
  fingerprint?: DashboardLoginRequestFingerprint;
  now?: Date | number;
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

function clientIdentifierSignal(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  const userAgent = request.headers.get("user-agent")?.slice(0, 120) ?? "unknown-agent";

  return `${forwardedFor || realIp || cfIp || "local"}:${userAgent}`;
}

function userAgentHash(request: Request) {
  const userAgent = request.headers.get("user-agent")?.trim();

  return userAgent ? hashValue(userAgent.slice(0, 512)) : null;
}

export function createDashboardLoginRequestFingerprint(request: Request): DashboardLoginRequestFingerprint {
  return {
    scope: "dashboard_login",
    identifierHash: hashValue(clientIdentifierSignal(request)),
    route: new URL(request.url).pathname.slice(0, 160),
    userAgentHash: userAgentHash(request),
  };
}

export function validateDashboardLoginRateLimitConfig(
  env: NodeJS.ProcessEnv = process.env,
): DashboardLoginRateLimitConfig {
  if (env.NODE_ENV !== "production") {
    return {
      backend: "memory",
      durable: false,
    };
  }

  const backend = env[DASHBOARD_LOGIN_RATE_LIMIT_BACKEND_ENV]?.trim().toLowerCase();

  if (!backend || !productionBackends.has(backend)) {
    throw authConfigError();
  }

  return {
    backend: backend as DashboardLoginRateLimitBackend,
    durable: backend === "database",
  };
}

function assertMemoryRateLimit(fingerprint: DashboardLoginRequestFingerprint, nowMs: number) {
  const key = `${fingerprint.scope}:${fingerprint.route}:${fingerprint.identifierHash}`;
  const existing = rateBuckets.get(key);

  // Defense in depth for local/dev and for production deployments with edge/Redis/database enforcement.
  if (!existing || existing.resetAt <= nowMs) {
    rateBuckets.set(key, { count: 1, resetAt: nowMs + loginRateLimit.windowMs });
    return;
  }

  if (existing.count >= loginRateLimit.max) {
    throw new ApiError("RATE_LIMITED", "Too many login attempts. Please try again later.", 429, {
      retryAfterMs: existing.resetAt - nowMs,
    });
  }

  existing.count += 1;
}

async function recordDatabaseRateLimitedAttempt(
  fingerprint: DashboardLoginRequestFingerprint,
  client: PrismaClientLike,
  now: Date,
  resetAt: Date,
) {
  await client.loginAttempt.create({
    data: {
      identifierHash: fingerprint.identifierHash,
      route: fingerprint.route,
      outcome: "RATE_LIMITED",
      failureReason: "request_rate_limit",
      userAgentHash: fingerprint.userAgentHash,
      lockedUntil: resetAt,
      createdAt: now,
    },
  });
}

async function assertDatabaseRateLimit(
  fingerprint: DashboardLoginRequestFingerprint,
  client: PrismaClientLike,
  now: Date,
) {
  const resetAt = new Date(now.getTime() + loginRateLimit.windowMs);
  const where = {
    scope_identifierHash_route: {
      scope: fingerprint.scope,
      identifierHash: fingerprint.identifierHash,
      route: fingerprint.route,
    },
  };
  const existing = await client.loginRateLimitBucket.findUnique({ where });

  if (!existing || existing.resetAt <= now) {
    await client.loginRateLimitBucket.upsert({
      where,
      create: {
        scope: fingerprint.scope,
        identifierHash: fingerprint.identifierHash,
        route: fingerprint.route,
        count: 1,
        resetAt,
        lastSeenAt: now,
      },
      update: {
        count: 1,
        resetAt,
        lastSeenAt: now,
      },
    });
    return;
  }

  if (existing.count >= loginRateLimit.max) {
    await client.loginRateLimitBucket.update({
      where,
      data: {
        lastSeenAt: now,
      },
    });
    await recordDatabaseRateLimitedAttempt(fingerprint, client, now, existing.resetAt);
    throw new ApiError("RATE_LIMITED", "Too many login attempts. Please try again later.", 429, {
      retryAfterMs: existing.resetAt.getTime() - now.getTime(),
    });
  }

  await client.loginRateLimitBucket.update({
    where,
    data: {
      count: { increment: 1 },
      lastSeenAt: now,
    },
  });
}

export async function assertDashboardLoginRateLimit(
  request: Request,
  options: DashboardLoginRateLimitOptions = {},
) {
  const config = validateDashboardLoginRateLimitConfig();
  const fingerprint = options.fingerprint ?? createDashboardLoginRequestFingerprint(request);
  const now = toDate(options.now);

  if (config.backend === "database") {
    await assertDatabaseRateLimit(fingerprint, options.client ?? prisma, now);
    return;
  }

  assertMemoryRateLimit(fingerprint, now.getTime());
}

export function resetDashboardLoginRateLimitForTests() {
  rateBuckets.clear();
}
