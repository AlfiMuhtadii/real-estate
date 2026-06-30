import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { asObject, normalizeEmail, optionalString, requiredString, type JsonObject } from "@/lib/api/validation";
import {
  assertDashboardAccountNotLocked,
  recordDashboardFailedLogin,
  recordDashboardSuccessfulLogin,
  resetDashboardAccountLockoutForTests,
} from "@/lib/auth/account-lockout";
import { createDashboardCsrfToken } from "@/lib/auth/csrf";
import {
  assertDashboardLoginRateLimit,
  type DashboardLoginRequestFingerprint,
  resetDashboardLoginRateLimitForTests as resetDashboardLoginRequestRateLimitForTests,
} from "@/lib/auth/login-rate-limit";
import { verifyDashboardPassword } from "@/lib/auth/password";
import { assertDashboardProductionAuthConfig } from "@/lib/auth/production-config";
import {
  createDashboardSessionToken,
  type CreateDashboardSessionInput,
  type DashboardSessionSigningOptions,
} from "@/lib/auth/session";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export type DashboardLoginRequestMetadata = {
  requestId: string;
  userAgent?: string | null;
  requestFingerprint?: DashboardLoginRequestFingerprint | null;
};

export type DashboardLoginInput = {
  email: string;
  password: string;
  tenantSlug: string | null;
};

export type DashboardSessionIssueOptions = DashboardSessionSigningOptions & {
  sessionTtlSeconds?: number;
};

export type DashboardSessionIssueResult = {
  user: {
    email: string;
    name: string;
  };
  tenant: {
    slug: string;
    name: string;
  };
  role: {
    slug: string;
    name: string;
  } | null;
  permissions: string[];
  session: {
    tokenType: "Bearer";
    accessToken: string;
    csrfToken: string;
    issuedAt: string;
    expiresAt: string;
    expiresInSeconds: number;
  };
};

const maxLoginPayloadBytes = 8 * 1024;
const textEncoder = new TextEncoder();

function invalidCredentials() {
  return new ApiError("UNAUTHORIZED", "Invalid dashboard credentials.", 401);
}

function assertJsonContentType(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (!contentType.includes("application/json")) {
    throw new ApiError("UNSUPPORTED_MEDIA_TYPE", "Request body must use application/json.", 415);
  }
}

function assertContentLength(request: Request) {
  const rawContentLength = request.headers.get("content-length");

  if (!rawContentLength) {
    return;
  }

  const contentLength = Number(rawContentLength);

  if (Number.isFinite(contentLength) && contentLength > maxLoginPayloadBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413, {
      maxBytes: maxLoginPayloadBytes,
    });
  }
}

function parseJsonBody(rawBody: string) {
  try {
    return JSON.parse(rawBody) as unknown;
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON.", 400);
  }
}

function assertPayloadSize(rawBody: string) {
  const bodyBytes = textEncoder.encode(rawBody).byteLength;

  if (bodyBytes > maxLoginPayloadBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413, {
      maxBytes: maxLoginPayloadBytes,
    });
  }
}

export type DashboardLoginBodyReadOptions = {
  client?: PrismaClientLike;
  fingerprint?: DashboardLoginRequestFingerprint;
  now?: Date | number;
};

export async function readDashboardLoginJsonBody(
  request: Request,
  options: DashboardLoginBodyReadOptions = {},
): Promise<JsonObject> {
  assertDashboardProductionAuthConfig();
  assertJsonContentType(request);
  assertContentLength(request);
  await assertDashboardLoginRateLimit(request, options);

  const rawBody = await request.text();
  assertPayloadSize(rawBody);

  return asObject(parseJsonBody(rawBody));
}

export function parseDashboardLoginInput(body: JsonObject): DashboardLoginInput {
  const email = normalizeEmail(body.email, "email");

  if (!email) {
    throw new ApiError("VALIDATION_ERROR", "email is required.", 400);
  }

  return {
    email,
    password: requiredString(body.password, "password", 256),
    tenantSlug: optionalString(body.tenantSlug, "tenantSlug", 120)?.toLowerCase() ?? null,
  };
}

function toIsoString(unixSeconds: number) {
  return new Date(unixSeconds * 1000).toISOString();
}

function attemptContext(
  input: DashboardLoginInput,
  metadata: DashboardLoginRequestMetadata,
  overrides: {
    userId?: string | null;
    tenantId?: string | null;
    tenantSlug?: string | null;
    failureReason?: string | null;
  } = {},
) {
  return {
    identifierHash: metadata.requestFingerprint?.identifierHash ?? null,
    route: metadata.requestFingerprint?.route ?? null,
    requestId: metadata.requestId,
    userAgentHash: metadata.requestFingerprint?.userAgentHash ?? null,
    tenantSlug: overrides.tenantSlug ?? input.tenantSlug,
    userId: overrides.userId ?? null,
    tenantId: overrides.tenantId ?? null,
    failureReason: overrides.failureReason ?? null,
  };
}

export async function issueDashboardSession(
  input: DashboardLoginInput,
  metadata: DashboardLoginRequestMetadata,
  client: PrismaClientLike = prisma,
  options: DashboardSessionIssueOptions = {},
): Promise<DashboardSessionIssueResult> {
  assertDashboardProductionAuthConfig();
  await assertDashboardAccountNotLocked(input.email, {
    client,
    context: attemptContext(input, metadata),
    now: options.now,
  });

  const user = await client.user.findUnique({
    where: {
      email: input.email,
    },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      isActive: true,
      tenantUsers: {
        where: {
          tenant: {
            is: {
              status: "ACTIVE",
              ...(input.tenantSlug ? { slug: input.tenantSlug } : {}),
            },
          },
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          tenantId: true,
          roleId: true,
          tenant: {
            select: {
              name: true,
              slug: true,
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
      },
    },
  });

  const passwordMatches = await verifyDashboardPassword(input.password, user?.passwordHash);

  if (!user || !user.isActive || !passwordMatches) {
    await recordDashboardFailedLogin(input.email, {
      client,
      context: attemptContext(input, metadata, {
        userId: user?.id ?? null,
        failureReason: "invalid_credentials",
      }),
      now: options.now,
    });
    throw invalidCredentials();
  }

  const tenantUser = user.tenantUsers[0];

  if (!tenantUser) {
    await recordDashboardFailedLogin(input.email, {
      client,
      context: attemptContext(input, metadata, {
        userId: user.id,
        failureReason: "no_active_tenant_membership",
      }),
      now: options.now,
    });
    throw invalidCredentials();
  }

  const sessionInput: CreateDashboardSessionInput = {
    userId: user.id,
    email: user.email,
    tenantSlug: tenantUser.tenant.slug,
  };

  if (options.sessionTtlSeconds !== undefined) {
    sessionInput.expiresInSeconds = options.sessionTtlSeconds;
  }

  const signedSession = createDashboardSessionToken(sessionInput, options);
  const csrfToken = createDashboardCsrfToken(
    {
      userId: user.id,
      tenantId: tenantUser.tenantId,
      sessionId: signedSession.claims.sid,
    },
    options,
  );
  const permissions = tenantUser.role?.rolePermissions.map((item) => item.permission.key) ?? [];
  const issuedAt = toIsoString(signedSession.claims.iat);
  const expiresAt = toIsoString(signedSession.claims.exp);

  await client.auditLog.create({
    data: {
      tenantId: tenantUser.tenantId,
      actorUserId: user.id,
      action: "CREATE",
      entityType: "dashboard_session",
      entityId: signedSession.claims.sid,
      after: {
        userEmail: user.email,
        tenantSlug: tenantUser.tenant.slug,
        roleSlug: tenantUser.role?.slug ?? null,
        issuedAt,
        expiresAt,
      } satisfies Prisma.InputJsonObject,
      metadata: {
        requestId: metadata.requestId,
        authEvent: "dashboard_login",
        userAgent: metadata.userAgent?.slice(0, 180),
      } satisfies Prisma.InputJsonObject,
    },
  });
  await recordDashboardSuccessfulLogin(input.email, {
    client,
    context: attemptContext(input, metadata, {
      userId: user.id,
      tenantId: tenantUser.tenantId,
      tenantSlug: tenantUser.tenant.slug,
    }),
    now: options.now,
  });

  return {
    user: {
      email: user.email,
      name: user.name,
    },
    tenant: {
      slug: tenantUser.tenant.slug,
      name: tenantUser.tenant.name,
    },
    role: tenantUser.role
      ? {
          slug: tenantUser.role.slug,
          name: tenantUser.role.name,
        }
      : null,
    permissions,
    session: {
      tokenType: "Bearer",
      accessToken: signedSession.token,
      csrfToken,
      issuedAt,
      expiresAt,
      expiresInSeconds: signedSession.claims.exp - signedSession.claims.iat,
    },
  };
}

export function resetDashboardLoginRateLimitForTests() {
  resetDashboardLoginRequestRateLimitForTests();
  resetDashboardAccountLockoutForTests();
}
