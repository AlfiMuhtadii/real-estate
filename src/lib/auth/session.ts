import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/api/response";

export const DASHBOARD_SESSION_COOKIE_NAME = "gpa_dashboard_session";
export const DASHBOARD_SESSION_SECRET_ENV = "DASHBOARD_SESSION_SECRET";
export const DASHBOARD_SESSION_TYPE = "dashboard_session";

const jwtHeader = {
  alg: "HS256",
  typ: "JWT",
} as const;

const defaultSessionTtlSeconds = 60 * 60 * 8;
const minimumSecretLength = 32;

// Local fallback is intentionally not a production secret. Production must inject DASHBOARD_SESSION_SECRET.
const localDevSessionSecret = "local-dev-only-dashboard-session-secret-replace-before-production";

export type DashboardSessionClaims = {
  typ: typeof DASHBOARD_SESSION_TYPE;
  sub: string;
  email: string;
  sid: string;
  iat: number;
  exp: number;
  tenantSlug?: string;
};

export type DashboardSessionSigningOptions = {
  now?: number;
  secret?: string;
};

export type CreateDashboardSessionInput = {
  userId: string;
  email: string;
  tenantSlug?: string | null;
  sessionId?: string | null;
  expiresInSeconds?: number;
};

export type CreatedDashboardSession = {
  token: string;
  claims: DashboardSessionClaims;
};

function getUnixTime(now = Date.now()) {
  return Math.floor(now / 1000);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeClaimString(value: unknown, fieldName: string, maxLength = 255) {
  if (typeof value !== "string") {
    throw invalidSession(`${fieldName} must be a string.`);
  }

  const normalized = value.trim();

  if (!normalized || normalized.length > maxLength) {
    throw invalidSession(`${fieldName} is invalid.`);
  }

  return normalized;
}

function normalizeOptionalClaimString(value: unknown, fieldName: string, maxLength = 255) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return normalizeClaimString(value, fieldName, maxLength);
}

function normalizeClaimEmail(value: unknown) {
  const email = normalizeClaimString(value, "email", 320).toLowerCase();

  if (!email.includes("@")) {
    throw invalidSession("email is invalid.");
  }

  return email;
}

function normalizeUnixTimestamp(value: unknown, fieldName: string) {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw invalidSession(`${fieldName} is invalid.`);
  }

  return value;
}

function invalidSession(message = "Dashboard session is invalid.") {
  return new ApiError("UNAUTHORIZED", message, 401);
}

function base64UrlEncode(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecodeJson(segment: string) {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as unknown;
  } catch {
    throw invalidSession();
  }
}

function signInput(signingInput: string, secret: string) {
  return createHmac("sha256", secret).update(signingInput).digest();
}

function signInputAsSegment(signingInput: string, secret: string) {
  return signInput(signingInput, secret).toString("base64url");
}

function verifySignature(signingInput: string, signatureSegment: string, secret: string) {
  const expected = signInput(signingInput, secret);
  const provided = Buffer.from(signatureSegment, "base64url");

  if (provided.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(provided, expected);
}

function authConfigError() {
  return new ApiError("INTERNAL_ERROR", "Dashboard auth configuration is invalid.", 500);
}

function normalizeSecret(secret: string | undefined) {
  const normalized = secret?.trim();

  return normalized && normalized.length >= minimumSecretLength ? normalized : null;
}

function isWeakProductionSecret(secret: string) {
  const normalized = secret.trim().toLowerCase();
  const uniqueCharacters = new Set(normalized).size;

  return (
    normalized === localDevSessionSecret ||
    normalized.includes("replace-before-production") ||
    normalized.includes("change-me") ||
    normalized.includes("changeme") ||
    normalized.includes("default-secret") ||
    normalized.includes("dashboard-session-secret") ||
    uniqueCharacters < 8
  );
}

export function validateDashboardSessionSecret(
  secret: string | undefined,
  options: { production?: boolean } = {},
) {
  const normalized = normalizeSecret(secret);

  if (!normalized) {
    throw authConfigError();
  }

  if (options.production && isWeakProductionSecret(normalized)) {
    throw authConfigError();
  }

  return normalized;
}

export function getDashboardSessionSecret(secretOverride?: string) {
  const isProduction = process.env.NODE_ENV === "production";
  const explicitSecret = secretOverride === undefined
    ? null
    : validateDashboardSessionSecret(secretOverride, { production: isProduction });

  if (explicitSecret) {
    return explicitSecret;
  }

  const envSecret = process.env[DASHBOARD_SESSION_SECRET_ENV] === undefined
    ? null
    : validateDashboardSessionSecret(process.env[DASHBOARD_SESSION_SECRET_ENV], { production: isProduction });

  if (envSecret) {
    return envSecret;
  }

  if (isProduction) {
    throw authConfigError();
  }

  return localDevSessionSecret;
}

function normalizeClaims(value: unknown): DashboardSessionClaims {
  if (!isRecord(value)) {
    throw invalidSession();
  }

  if (value.typ !== DASHBOARD_SESSION_TYPE) {
    throw invalidSession();
  }

  const tenantSlug = normalizeOptionalClaimString(value.tenantSlug, "tenantSlug", 120)?.toLowerCase();
  const claims: DashboardSessionClaims = {
    typ: DASHBOARD_SESSION_TYPE,
    sub: normalizeClaimString(value.sub, "sub", 128),
    email: normalizeClaimEmail(value.email),
    sid: normalizeClaimString(value.sid, "sid", 128),
    iat: normalizeUnixTimestamp(value.iat, "iat"),
    exp: normalizeUnixTimestamp(value.exp, "exp"),
    ...(tenantSlug ? { tenantSlug } : {}),
  };

  if (claims.exp <= claims.iat) {
    throw invalidSession();
  }

  return claims;
}

function assertJwtHeader(value: unknown) {
  if (!isRecord(value) || value.alg !== jwtHeader.alg || value.typ !== jwtHeader.typ) {
    throw invalidSession();
  }
}

export function createDashboardSessionToken(
  input: CreateDashboardSessionInput,
  options: DashboardSessionSigningOptions = {},
): CreatedDashboardSession {
  const now = getUnixTime(options.now);
  const expiresInSeconds = input.expiresInSeconds ?? defaultSessionTtlSeconds;
  const tenantSlug = normalizeOptionalClaimString(input.tenantSlug, "tenantSlug", 120)?.toLowerCase();
  const claims: DashboardSessionClaims = {
    typ: DASHBOARD_SESSION_TYPE,
    sub: normalizeClaimString(input.userId, "userId", 128),
    email: normalizeClaimEmail(input.email),
    sid: normalizeOptionalClaimString(input.sessionId, "sessionId", 128) ?? randomUUID(),
    iat: now,
    exp: now + expiresInSeconds,
    ...(tenantSlug ? { tenantSlug } : {}),
  };
  const encodedHeader = base64UrlEncode(JSON.stringify(jwtHeader));
  const encodedPayload = base64UrlEncode(JSON.stringify(claims));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = signInputAsSegment(signingInput, getDashboardSessionSecret(options.secret));

  return {
    token: `${signingInput}.${signature}`,
    claims,
  };
}

export function verifyDashboardSessionToken(
  token: string,
  options: DashboardSessionSigningOptions = {},
): DashboardSessionClaims {
  const parts = token.split(".");

  if (parts.length !== 3) {
    throw invalidSession();
  }

  const [encodedHeader, encodedPayload, signature] = parts;

  if (!encodedHeader || !encodedPayload || !signature) {
    throw invalidSession();
  }

  assertJwtHeader(base64UrlDecodeJson(encodedHeader));

  const signingInput = `${encodedHeader}.${encodedPayload}`;

  if (!verifySignature(signingInput, signature, getDashboardSessionSecret(options.secret))) {
    throw invalidSession();
  }

  const claims = normalizeClaims(base64UrlDecodeJson(encodedPayload));
  const now = getUnixTime(options.now);

  if (claims.exp <= now) {
    throw new ApiError("UNAUTHORIZED", "Dashboard session has expired.", 401);
  }

  return claims;
}

function readCookieValue(cookieHeader: string | null, cookieName: string) {
  if (!cookieHeader) {
    return null;
  }

  for (const pair of cookieHeader.split(";")) {
    const [rawName, ...rawValueParts] = pair.trim().split("=");

    if (rawName === cookieName) {
      try {
        return decodeURIComponent(rawValueParts.join("="));
      } catch {
        throw invalidSession("Dashboard session cookie is invalid.");
      }
    }
  }

  return null;
}

export function readDashboardSessionToken(request: Request) {
  const authorization = request.headers.get("authorization")?.trim();

  if (authorization) {
    const [scheme, token, extra] = authorization.split(/\s+/);

    if (scheme?.toLowerCase() !== "bearer" || !token || extra) {
      throw invalidSession("Authorization header must use a bearer token.");
    }

    return token;
  }

  return readCookieValue(request.headers.get("cookie"), DASHBOARD_SESSION_COOKIE_NAME);
}

export function readDashboardSession(request: Request, options: DashboardSessionSigningOptions = {}) {
  const token = readDashboardSessionToken(request);

  if (!token) {
    return null;
  }

  return verifyDashboardSessionToken(token, options);
}
