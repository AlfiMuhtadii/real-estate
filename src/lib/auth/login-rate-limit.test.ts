import type { PrismaClientLike } from "@/lib/db/prisma";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  DASHBOARD_LOGIN_RATE_LIMIT_BACKEND_ENV,
  DASHBOARD_LOGIN_RATE_LIMIT_MAX,
  assertDashboardLoginRateLimit,
  createDashboardLoginRequestFingerprint,
  resetDashboardLoginRateLimitForTests,
} from "@/lib/auth/login-rate-limit";

function bucketKey(value: { scope: string; identifierHash: string; route: string }) {
  return `${value.scope}:${value.identifierHash}:${value.route}`;
}

function createDatabaseRateLimitClient() {
  const buckets = new Map<string, Record<string, unknown>>();
  const attempts: Record<string, unknown>[] = [];
  const client = {
    loginRateLimitBucket: {
      findUnique: async (args: { where: { scope_identifierHash_route: { scope: string; identifierHash: string; route: string } } }) => {
        return buckets.get(bucketKey(args.where.scope_identifierHash_route)) ?? null;
      },
      upsert: async (args: {
        where: { scope_identifierHash_route: { scope: string; identifierHash: string; route: string } };
        create: Record<string, unknown>;
        update: Record<string, unknown>;
      }) => {
        const key = bucketKey(args.where.scope_identifierHash_route);
        const next = {
          ...(buckets.get(key) ? args.update : args.create),
          scope: args.where.scope_identifierHash_route.scope,
          identifierHash: args.where.scope_identifierHash_route.identifierHash,
          route: args.where.scope_identifierHash_route.route,
        };
        buckets.set(key, next);

        return next;
      },
      update: async (args: {
        where: { scope_identifierHash_route: { scope: string; identifierHash: string; route: string } };
        data: { count?: { increment: number }; lastSeenAt?: Date };
      }) => {
        const key = bucketKey(args.where.scope_identifierHash_route);
        const existing = buckets.get(key);

        if (!existing) {
          throw new Error("Missing bucket");
        }

        if (args.data.count?.increment) {
          existing.count = Number(existing.count) + args.data.count.increment;
        }

        if (args.data.lastSeenAt) {
          existing.lastSeenAt = args.data.lastSeenAt;
        }

        return existing;
      },
    },
    loginAttempt: {
      create: async (args: { data: Record<string, unknown> }) => {
        attempts.push(args.data);
        return args.data;
      },
    },
  } as unknown as PrismaClientLike;

  return { client, buckets, attempts };
}

describe("dashboard login rate limit backend", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetDashboardLoginRateLimitForTests();
  });

  it("uses a durable database bucket when configured for production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(DASHBOARD_LOGIN_RATE_LIMIT_BACKEND_ENV, "database");
    const { client, buckets, attempts } = createDatabaseRateLimitClient();
    const request = new Request("https://example.test/api/dashboard/auth/session", {
      headers: {
        "user-agent": "vitest-agent",
        "x-forwarded-for": "203.0.113.10",
      },
    });
    const fingerprint = createDashboardLoginRequestFingerprint(request);
    const now = new Date("2026-06-26T00:00:00.000Z");

    for (let attempt = 0; attempt < DASHBOARD_LOGIN_RATE_LIMIT_MAX; attempt += 1) {
      await assertDashboardLoginRateLimit(request, { client, fingerprint, now });
    }

    await expect(assertDashboardLoginRateLimit(request, { client, fingerprint, now })).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    } satisfies Partial<ApiError>);

    const bucket = buckets.get(bucketKey(fingerprint));
    expect(bucket?.count).toBe(DASHBOARD_LOGIN_RATE_LIMIT_MAX);
    expect(attempts).toHaveLength(1);
    expect(attempts[0]).toMatchObject({
      identifierHash: fingerprint.identifierHash,
      route: "/api/dashboard/auth/session",
      outcome: "RATE_LIMITED",
      failureReason: "request_rate_limit",
    });
    expect(JSON.stringify(attempts)).not.toContain("203.0.113.10");
  });
});
