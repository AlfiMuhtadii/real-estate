import type { PrismaClientLike } from "@/lib/db/prisma";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  DASHBOARD_ACCOUNT_LOCKOUT_BACKEND_ENV,
  DASHBOARD_ACCOUNT_LOCKOUT_MAX_FAILURES,
  assertDashboardAccountNotLocked,
  hashDashboardAuthEmail,
  recordDashboardFailedLogin,
  recordDashboardSuccessfulLogin,
  resetDashboardAccountLockoutForTests,
} from "@/lib/auth/account-lockout";

function createDatabaseLockoutClient() {
  const lockouts = new Map<string, Record<string, unknown>>();
  const attempts: Record<string, unknown>[] = [];
  const client = {
    accountLockout: {
      findUnique: async (args: { where: { emailHash: string } }) => {
        return lockouts.get(args.where.emailHash) ?? null;
      },
      update: async (args: { where: { emailHash: string }; data: Record<string, unknown> }) => {
        const existing = lockouts.get(args.where.emailHash);

        if (!existing) {
          throw new Error("Missing account lockout row");
        }

        Object.assign(existing, args.data);
        return existing;
      },
      upsert: async (args: {
        where: { emailHash: string };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const existing = lockouts.get(args.where.emailHash);
        const next = existing ? { ...existing, ...args.update } : { ...args.create };
        lockouts.set(args.where.emailHash, next);

        return next;
      },
    },
    loginAttempt: {
      create: async (args: { data: Record<string, unknown> }) => {
        attempts.push(args.data);
        return args.data;
      },
    },
  } as unknown as PrismaClientLike;

  return { client, lockouts, attempts };
}

describe("dashboard account lockout backend", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDashboardAccountLockoutForTests();
  });

  it("persists failed login state and locks the account when database-backed", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(DASHBOARD_ACCOUNT_LOCKOUT_BACKEND_ENV, "database");
    const { client, lockouts, attempts } = createDatabaseLockoutClient();
    const email = "Admin@GpaTheLuxury.Example";
    const emailHash = hashDashboardAuthEmail(email);
    const context = {
      identifierHash: "client_hash",
      route: "/api/dashboard/auth/session",
      requestId: "request_1",
      userAgentHash: "user_agent_hash",
      tenantSlug: "gpa-the-luxury-demo",
      failureReason: "invalid_credentials",
    };

    for (let attempt = 1; attempt < DASHBOARD_ACCOUNT_LOCKOUT_MAX_FAILURES; attempt += 1) {
      await recordDashboardFailedLogin(email, {
        client,
        context,
        now: new Date("2026-06-26T00:00:00.000Z"),
      });
    }

    await expect(
      recordDashboardFailedLogin(email, {
        client,
        context,
        now: new Date("2026-06-26T00:00:01.000Z"),
      }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    } satisfies Partial<ApiError>);

    expect(lockouts.get(emailHash)).toMatchObject({
      emailHash,
      failureCount: DASHBOARD_ACCOUNT_LOCKOUT_MAX_FAILURES,
    });
    expect(lockouts.get(emailHash)?.lockedUntil).toBeInstanceOf(Date);
    expect(attempts.at(-1)).toMatchObject({
      emailHash,
      identifierHash: "client_hash",
      outcome: "LOCKED",
      failureReason: "invalid_credentials",
    });
    expect(JSON.stringify(attempts)).not.toContain("Admin@GpaTheLuxury.Example");

    await expect(
      assertDashboardAccountNotLocked(email, {
        client,
        context,
        now: new Date("2026-06-26T00:00:02.000Z"),
      }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    } satisfies Partial<ApiError>);
    expect(attempts.at(-1)).toMatchObject({
      outcome: "LOCKED",
      failureReason: "account_locked",
    });
  });

  it("clears durable lockout state after a successful login", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(DASHBOARD_ACCOUNT_LOCKOUT_BACKEND_ENV, "database");
    const { client, lockouts, attempts } = createDatabaseLockoutClient();
    const email = "admin@gpatheluxury.example";
    const emailHash = hashDashboardAuthEmail(email);

    await recordDashboardFailedLogin(email, {
      client,
      context: {
        identifierHash: "client_hash",
        route: "/api/dashboard/auth/session",
        failureReason: "invalid_credentials",
      },
      now: new Date("2026-06-26T00:00:00.000Z"),
    });
    await recordDashboardSuccessfulLogin(email, {
      client,
      context: {
        identifierHash: "client_hash",
        route: "/api/dashboard/auth/session",
        userId: "10000000-0000-4000-8000-000000000101",
        tenantId: "10000000-0000-4000-8000-000000000001",
        tenantSlug: "gpa-the-luxury-demo",
      },
      now: new Date("2026-06-26T00:00:03.000Z"),
    });

    expect(lockouts.get(emailHash)).toMatchObject({
      failureCount: 0,
      lockedUntil: null,
    });
    expect(attempts.at(-1)).toMatchObject({
      outcome: "SUCCESS",
      emailHash,
      userId: "10000000-0000-4000-8000-000000000101",
      tenantId: "10000000-0000-4000-8000-000000000001",
    });
  });
});
