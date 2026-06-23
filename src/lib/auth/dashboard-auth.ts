import { ApiError } from "@/lib/api/response";
import { normalizeEmail, optionalString } from "@/lib/api/validation";
import { readDashboardSession, type DashboardSessionSigningOptions } from "@/lib/auth/session";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import { hasPermission, type PermissionKey } from "@/lib/rbac/permissions";

export const DEV_DASHBOARD_USER_EMAIL_HEADER = "x-gpa-dev-user-email";
export const DEV_DASHBOARD_TENANT_SLUG_HEADER = "x-gpa-dev-tenant-slug";

export type DashboardAuthResolveOptions = DashboardSessionSigningOptions;
export type DashboardAuthSource = "signed_session" | "dev_header";

export type DashboardAuthContext = {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  userId: string;
  userEmail: string;
  userName: string;
  tenantUserId: string;
  roleId: string | null;
  roleSlug: string | null;
  roleName: string | null;
  permissionKeys: string[];
  authSource: DashboardAuthSource;
  sessionId: string | null;
  sessionIssuedAt: number | null;
  sessionExpiresAt: number | null;
};

type DashboardAuthIdentity = {
  source: DashboardAuthSource;
  email: string;
  tenantSlug: string | null;
  userId: string | null;
  sessionId: string | null;
  sessionIssuedAt: number | null;
  sessionExpiresAt: number | null;
};

function readDevUserEmail(request: Request) {
  const email = normalizeEmail(request.headers.get(DEV_DASHBOARD_USER_EMAIL_HEADER), DEV_DASHBOARD_USER_EMAIL_HEADER);

  if (!email) {
    throw new ApiError("UNAUTHORIZED", "Dashboard authentication is required.", 401, {
      expectedHeader: DEV_DASHBOARD_USER_EMAIL_HEADER,
    });
  }

  return email;
}

function readDevTenantSlug(request: Request) {
  const tenantSlug = optionalString(request.headers.get(DEV_DASHBOARD_TENANT_SLUG_HEADER), DEV_DASHBOARD_TENANT_SLUG_HEADER, 120);

  return tenantSlug?.toLowerCase() ?? null;
}

function readDevDashboardIdentity(request: Request): DashboardAuthIdentity {
  return {
    source: "dev_header",
    email: readDevUserEmail(request),
    tenantSlug: readDevTenantSlug(request),
    userId: null,
    sessionId: null,
    sessionIssuedAt: null,
    sessionExpiresAt: null,
  };
}

function readDashboardAuthIdentity(
  request: Request,
  options: DashboardAuthResolveOptions = {},
): DashboardAuthIdentity {
  const session = readDashboardSession(request, options);

  if (session) {
    return {
      source: "signed_session",
      email: session.email,
      tenantSlug: session.tenantSlug ?? null,
      userId: session.sub,
      sessionId: session.sid,
      sessionIssuedAt: session.iat,
      sessionExpiresAt: session.exp,
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new ApiError("UNAUTHORIZED", "Dashboard signed session is required.", 401);
  }

  // TODO: Remove after dashboard login/session issuance exists for local development.
  return readDevDashboardIdentity(request);
}

export async function resolveDashboardAuthContext(
  request: Request,
  client: PrismaClientLike = prisma,
  options: DashboardAuthResolveOptions = {},
): Promise<DashboardAuthContext> {
  const identity = readDashboardAuthIdentity(request, options);
  const userFilter = identity.userId
    ? { id: identity.userId, email: identity.email, isActive: true }
    : { email: identity.email, isActive: true };

  const tenantUser = await client.tenantUser.findFirst({
    where: {
      user: {
        is: userFilter,
      },
      tenant: {
        is: {
          status: "ACTIVE",
          ...(identity.tenantSlug ? { slug: identity.tenantSlug } : {}),
        },
      },
    },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      tenantId: true,
      userId: true,
      roleId: true,
      tenant: {
        select: {
          name: true,
          slug: true,
        },
      },
      user: {
        select: {
          email: true,
          name: true,
        },
      },
      role: {
        select: {
          id: true,
          name: true,
          slug: true,
          rolePermissions: {
            select: {
              permission: {
                select: {
                  key: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!tenantUser) {
    throw new ApiError("UNAUTHORIZED", "Dashboard user is not active for this tenant.", 401);
  }

  return {
    tenantId: tenantUser.tenantId,
    tenantSlug: tenantUser.tenant.slug,
    tenantName: tenantUser.tenant.name,
    userId: tenantUser.userId,
    userEmail: tenantUser.user.email,
    userName: tenantUser.user.name,
    tenantUserId: tenantUser.id,
    roleId: tenantUser.roleId,
    roleSlug: tenantUser.role?.slug ?? null,
    roleName: tenantUser.role?.name ?? null,
    permissionKeys: tenantUser.role?.rolePermissions.map((item) => item.permission.key) ?? [],
    authSource: identity.source,
    sessionId: identity.sessionId,
    sessionIssuedAt: identity.sessionIssuedAt,
    sessionExpiresAt: identity.sessionExpiresAt,
  };
}

export async function requireDashboardAccess(
  request: Request,
  requiredPermission: PermissionKey,
  client: PrismaClientLike = prisma,
  options: DashboardAuthResolveOptions = {},
) {
  const auth = await resolveDashboardAuthContext(request, client, options);

  if (!hasPermission(auth.permissionKeys, requiredPermission)) {
    throw new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
      requiredPermission,
    });
  }

  return auth;
}

export async function requireDashboardAuth(
  request: Request,
  client: PrismaClientLike = prisma,
  options: DashboardAuthResolveOptions = {},
) {
  return resolveDashboardAuthContext(request, client, options);
}
