import { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { asObject, normalizeEmail, optionalString, requiredString, type JsonObject } from "@/lib/api/validation";
import { createDashboardCsrfToken } from "@/lib/auth/csrf";
import { verifyDashboardPassword } from "@/lib/auth/password";
import {
  createDashboardSessionToken,
  type CreateDashboardSessionInput,
  type DashboardSessionSigningOptions,
} from "@/lib/auth/session";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export type DashboardLoginRequestMetadata = {
  requestId: string;
  userAgent?: string | null;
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

type DashboardLoginRateLimitOptions = {
  max: number;
  windowMs: number;
};

type RateBucket = {
  count: number;
  resetAt: number;
};

const maxLoginPayloadBytes = 8 * 1024;
const loginRateLimit: DashboardLoginRateLimitOptions = {
  max: 20,
  windowMs: 60_000,
};
const rateBuckets = new Map<string, RateBucket>();
const textEncoder = new TextEncoder();

function invalidCredentials() {
  return new ApiError("UNAUTHORIZED", "Invalid dashboard credentials.", 401);
}

function clientIdentifier(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  const userAgent = request.headers.get("user-agent")?.slice(0, 120) ?? "unknown-agent";

  return `${forwardedFor || realIp || cfIp || "local"}:${userAgent}`;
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

function assertRateLimit(request: Request, now = Date.now()) {
  const path = new URL(request.url).pathname;
  const key = `dashboard_login:${path}:${clientIdentifier(request)}`;
  const existing = rateBuckets.get(key);

  // TODO: Replace this local in-memory limiter with Redis, durable storage, or edge-provider rate limiting.
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + loginRateLimit.windowMs });
    return;
  }

  if (existing.count >= loginRateLimit.max) {
    throw new ApiError("RATE_LIMITED", "Too many login attempts. Please try again later.", 429, {
      retryAfterMs: existing.resetAt - now,
    });
  }

  existing.count += 1;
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

export async function readDashboardLoginJsonBody(request: Request): Promise<JsonObject> {
  assertJsonContentType(request);
  assertContentLength(request);
  assertRateLimit(request);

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

export async function issueDashboardSession(
  input: DashboardLoginInput,
  metadata: DashboardLoginRequestMetadata,
  client: PrismaClientLike = prisma,
  options: DashboardSessionIssueOptions = {},
): Promise<DashboardSessionIssueResult> {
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
    throw invalidCredentials();
  }

  const tenantUser = user.tenantUsers[0];

  if (!tenantUser) {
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
  rateBuckets.clear();
}
