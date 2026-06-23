import type { PrismaClientLike } from "@/lib/db/prisma";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEV_DASHBOARD_TENANT_SLUG_HEADER,
  DEV_DASHBOARD_USER_EMAIL_HEADER,
  requireDashboardAccess,
  resolveDashboardAuthContext,
} from "@/lib/auth/dashboard-auth";
import { createDashboardSessionToken } from "@/lib/auth/session";
import { ApiError } from "@/lib/api/response";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

const testSecret = "test-dashboard-session-secret-at-least-32-bytes";

function request(headers: HeadersInit = {}) {
  return new Request("https://example.test/api/dashboard/projects", { headers });
}

function clientWithPermission(permissionKeys: string[]) {
  const calls: unknown[] = [];
  const client = {
    tenantUser: {
      findFirst: async (args: unknown) => {
        calls.push(args);
        return {
          id: "tenant_user_1",
          tenantId: "tenant_1",
          userId: "user_1",
          roleId: "role_1",
          tenant: {
            name: "Tenant One",
            slug: "tenant-one",
          },
          user: {
            email: "admin@example.test",
            name: "Admin",
          },
          role: {
            id: "role_1",
            name: "Owner",
            slug: "owner",
            rolePermissions: permissionKeys.map((key) => ({ permission: { key } })),
          },
        };
      },
    },
  } as unknown as PrismaClientLike;

  return { client, calls };
}

describe("dashboard auth guard", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed when the dev auth header is missing", async () => {
    const { client } = clientWithPermission([DASHBOARD_PERMISSIONS.PROJECT_READ]);

    await expect(requireDashboardAccess(request(), DASHBOARD_PERMISSIONS.PROJECT_READ, client)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    } satisfies Partial<ApiError>);
  });

  it("resolves active tenant membership from a signed session", async () => {
    const { client, calls } = clientWithPermission([DASHBOARD_PERMISSIONS.PROJECT_READ]);
    const { token } = createDashboardSessionToken(
      {
        userId: "user_1",
        email: "Admin@Example.Test",
        tenantSlug: "Tenant-One",
        sessionId: "session_1",
      },
      { secret: testSecret, now: 1_000_000 },
    );

    const auth = await resolveDashboardAuthContext(
      request({ authorization: `Bearer ${token}` }),
      client,
      { secret: testSecret, now: 1_001_000 },
    );

    expect(auth).toMatchObject({
      tenantId: "tenant_1",
      tenantSlug: "tenant-one",
      userEmail: "admin@example.test",
      authSource: "signed_session",
      sessionId: "session_1",
      permissionKeys: [DASHBOARD_PERMISSIONS.PROJECT_READ],
    });
    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          user: { is: { id: "user_1", email: "admin@example.test", isActive: true } },
          tenant: { is: { status: "ACTIVE", slug: "tenant-one" } },
        }),
      }),
    );
  });

  it("does not fall back to dev headers when a signed session is invalid", async () => {
    const { client, calls } = clientWithPermission([DASHBOARD_PERMISSIONS.PROJECT_READ]);

    await expect(
      resolveDashboardAuthContext(
        request({
          authorization: "Bearer invalid.token.value",
          [DEV_DASHBOARD_USER_EMAIL_HEADER]: "admin@example.test",
        }),
        client,
        { secret: testSecret, now: 1_001_000 },
      ),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    } satisfies Partial<ApiError>);
    expect(calls).toHaveLength(0);
  });

  it("rejects dev header authentication in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { client, calls } = clientWithPermission([DASHBOARD_PERMISSIONS.PROJECT_READ]);

    await expect(
      resolveDashboardAuthContext(request({ [DEV_DASHBOARD_USER_EMAIL_HEADER]: "admin@example.test" }), client),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    } satisfies Partial<ApiError>);
    expect(calls).toHaveLength(0);
  });

  it("resolves active tenant membership and normalizes user email", async () => {
    const { client, calls } = clientWithPermission([DASHBOARD_PERMISSIONS.PROJECT_READ]);

    const auth = await resolveDashboardAuthContext(
      request({
        [DEV_DASHBOARD_USER_EMAIL_HEADER]: "Admin@Example.Test",
        [DEV_DASHBOARD_TENANT_SLUG_HEADER]: "Tenant-One",
      }),
      client,
    );

    expect(auth).toMatchObject({
      tenantId: "tenant_1",
      tenantSlug: "tenant-one",
      userEmail: "admin@example.test",
      roleSlug: "owner",
      authSource: "dev_header",
      permissionKeys: [DASHBOARD_PERMISSIONS.PROJECT_READ],
    });
    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          user: { is: { email: "admin@example.test", isActive: true } },
          tenant: { is: { status: "ACTIVE", slug: "tenant-one" } },
        }),
      }),
    );
  });

  it("rejects authenticated users without the required permission", async () => {
    const { client } = clientWithPermission([DASHBOARD_PERMISSIONS.LEAD_READ]);

    await expect(
      requireDashboardAccess(
        request({ [DEV_DASHBOARD_USER_EMAIL_HEADER]: "admin@example.test" }),
        DASHBOARD_PERMISSIONS.PROJECT_READ,
        client,
      ),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
      details: { requiredPermission: DASHBOARD_PERMISSIONS.PROJECT_READ },
    } satisfies Partial<ApiError>);
  });
});
