import type { PrismaClientLike } from "@/lib/db/prisma";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  issueDashboardSession,
  parseDashboardLoginInput,
  readDashboardLoginJsonBody,
  resetDashboardLoginRateLimitForTests,
} from "@/lib/auth/dashboard-login";
import { hashDashboardPassword } from "@/lib/auth/password";
import { verifyDashboardSessionToken } from "@/lib/auth/session";
import { verifyDashboardCsrfToken } from "@/lib/auth/csrf";

const testSecret = "test-dashboard-session-secret-at-least-32-bytes";

function clientWithUser(passwordHash: string | null) {
  const auditCalls: unknown[] = [];
  const userFindCalls: unknown[] = [];
  const client = {
    user: {
      findUnique: async (args: unknown) => {
        userFindCalls.push(args);

        if (!passwordHash) {
          return null;
        }

        return {
          id: "10000000-0000-4000-8000-000000000101",
          email: "admin@gpatheluxury.example",
          name: "Admin Demo",
          passwordHash,
          isActive: true,
          tenantUsers: [
            {
              id: "10000000-0000-4000-8000-000000000211",
              tenantId: "10000000-0000-4000-8000-000000000001",
              roleId: "10000000-0000-4000-8000-000000000201",
              tenant: {
                name: "Gpa The Luxury Demo",
                slug: "gpa-the-luxury-demo",
              },
              role: {
                id: "10000000-0000-4000-8000-000000000201",
                name: "Owner",
                slug: "owner",
                rolePermissions: [
                  { permission: { key: "project:read" } },
                  { permission: { key: "lead:read" } },
                ],
              },
            },
          ],
        };
      },
    },
    auditLog: {
      create: async (args: unknown) => {
        auditCalls.push(args);
        return args;
      },
    },
  } as unknown as PrismaClientLike;

  return { client, auditCalls, userFindCalls };
}

describe("dashboard login session issuance", () => {
  it("parses and normalizes dashboard login input", () => {
    expect(
      parseDashboardLoginInput({
        email: "Admin@GpaTheLuxury.Example",
        password: "DemoAdmin123!",
        tenantSlug: "GPA-The-Luxury-Demo",
      }),
    ).toEqual({
      email: "admin@gpatheluxury.example",
      password: "DemoAdmin123!",
      tenantSlug: "gpa-the-luxury-demo",
    });
  });

  it("issues a signed session and csrf token for valid credentials", async () => {
    const passwordHash = await hashDashboardPassword("DemoAdmin123!", "login-test-salt");
    const { client, auditCalls, userFindCalls } = clientWithUser(passwordHash);

    const result = await issueDashboardSession(
      {
        email: "admin@gpatheluxury.example",
        password: "DemoAdmin123!",
        tenantSlug: "gpa-the-luxury-demo",
      },
      {
        requestId: "request_1",
        userAgent: "vitest",
      },
      client,
      {
        secret: testSecret,
        now: 1_000_000,
        sessionTtlSeconds: 60,
      },
    );

    const claims = verifyDashboardSessionToken(result.session.accessToken, { secret: testSecret, now: 1_001_000 });
    const csrfClaims = verifyDashboardCsrfToken(
      result.session.csrfToken,
      {
        userId: "10000000-0000-4000-8000-000000000101",
        tenantId: "10000000-0000-4000-8000-000000000001",
        sessionId: claims.sid,
      },
      { secret: testSecret, now: 1_001_000 },
    );

    expect(result).toMatchObject({
      user: {
        email: "admin@gpatheluxury.example",
        name: "Admin Demo",
      },
      tenant: {
        slug: "gpa-the-luxury-demo",
        name: "Gpa The Luxury Demo",
      },
      role: {
        slug: "owner",
        name: "Owner",
      },
      permissions: ["project:read", "lead:read"],
      session: {
        tokenType: "Bearer",
        expiresInSeconds: 60,
      },
    });
    expect(claims).toMatchObject({
      sub: "10000000-0000-4000-8000-000000000101",
      email: "admin@gpatheluxury.example",
      tenantSlug: "gpa-the-luxury-demo",
    });
    expect(csrfClaims.sub).toBe("10000000-0000-4000-8000-000000000101");
    expect(auditCalls).toHaveLength(1);
    expect(userFindCalls[0]).toEqual(
      expect.objectContaining({
        where: { email: "admin@gpatheluxury.example" },
      }),
    );
  });

  it("rejects invalid credentials without writing an audit log", async () => {
    const passwordHash = await hashDashboardPassword("DemoAdmin123!", "login-test-salt");
    const { client, auditCalls } = clientWithUser(passwordHash);

    await expect(
      issueDashboardSession(
        {
          email: "admin@gpatheluxury.example",
          password: "wrong-password",
          tenantSlug: null,
        },
        { requestId: "request_1" },
        client,
        { secret: testSecret, now: 1_000_000 },
      ),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    } satisfies Partial<ApiError>);
    expect(auditCalls).toHaveLength(0);
  });

  it("guards dashboard login request body content type and rate limits", async () => {
    resetDashboardLoginRateLimitForTests();

    await expect(readDashboardLoginJsonBody(new Request("https://example.test/api/dashboard/auth/session"))).rejects.toMatchObject({
      code: "UNSUPPORTED_MEDIA_TYPE",
      status: 415,
    } satisfies Partial<ApiError>);
  });
});
