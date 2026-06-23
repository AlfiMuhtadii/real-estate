import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/api/response";
import { getDashboardSessionSecret } from "@/lib/auth/session";

export const DASHBOARD_CSRF_HEADER_NAME = "x-csrf-token";
export const DASHBOARD_CSRF_TYPE = "dashboard_csrf";

const defaultCsrfTtlSeconds = 60 * 60 * 2;
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

export type DashboardCsrfBinding = {
  userId: string;
  tenantId: string;
  sessionId?: string | null;
};

export type DashboardCsrfClaims = {
  typ: typeof DASHBOARD_CSRF_TYPE;
  sub: string;
  tenantId: string;
  nonce: string;
  iat: number;
  exp: number;
  sid?: string;
};

export type DashboardCsrfOptions = {
  now?: number;
  secret?: string;
  expiresInSeconds?: number;
};

function getUnixTime(now = Date.now()) {
  return Math.floor(now / 1000);
}

function invalidCsrf(message = "CSRF token is invalid.") {
  return new ApiError("FORBIDDEN", message, 403);
}

function normalizeString(value: unknown, fieldName: string, maxLength = 255) {
  if (typeof value !== "string") {
    throw invalidCsrf(`${fieldName} is invalid.`);
  }

  const normalized = value.trim();

  if (!normalized || normalized.length > maxLength) {
    throw invalidCsrf(`${fieldName} is invalid.`);
  }

  return normalized;
}

function normalizeOptionalString(value: unknown, fieldName: string, maxLength = 255) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  return normalizeString(value, fieldName, maxLength);
}

function normalizeUnixTimestamp(value: unknown, fieldName: string) {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw invalidCsrf(`${fieldName} is invalid.`);
  }

  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function base64UrlEncode(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecodeJson(segment: string) {
  try {
    return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as unknown;
  } catch {
    throw invalidCsrf();
  }
}

function signPayload(payloadSegment: string, secret: string) {
  return createHmac("sha256", secret).update(payloadSegment).digest();
}

function signPayloadAsSegment(payloadSegment: string, secret: string) {
  return signPayload(payloadSegment, secret).toString("base64url");
}

function verifySignature(payloadSegment: string, signatureSegment: string, secret: string) {
  const expected = signPayload(payloadSegment, secret);
  const provided = Buffer.from(signatureSegment, "base64url");

  if (provided.length !== expected.length) {
    return false;
  }

  return timingSafeEqual(provided, expected);
}

function normalizeClaims(value: unknown): DashboardCsrfClaims {
  if (!isRecord(value) || value.typ !== DASHBOARD_CSRF_TYPE) {
    throw invalidCsrf();
  }

  const sessionId = normalizeOptionalString(value.sid, "sid", 128);
  const claims: DashboardCsrfClaims = {
    typ: DASHBOARD_CSRF_TYPE,
    sub: normalizeString(value.sub, "sub", 128),
    tenantId: normalizeString(value.tenantId, "tenantId", 128),
    nonce: normalizeString(value.nonce, "nonce", 128),
    iat: normalizeUnixTimestamp(value.iat, "iat"),
    exp: normalizeUnixTimestamp(value.exp, "exp"),
    ...(sessionId ? { sid: sessionId } : {}),
  };

  if (claims.exp <= claims.iat) {
    throw invalidCsrf();
  }

  return claims;
}

export function createDashboardCsrfToken(binding: DashboardCsrfBinding, options: DashboardCsrfOptions = {}) {
  const now = getUnixTime(options.now);
  const sessionId = normalizeOptionalString(binding.sessionId, "sessionId", 128);
  const claims: DashboardCsrfClaims = {
    typ: DASHBOARD_CSRF_TYPE,
    sub: normalizeString(binding.userId, "userId", 128),
    tenantId: normalizeString(binding.tenantId, "tenantId", 128),
    nonce: randomUUID(),
    iat: now,
    exp: now + (options.expiresInSeconds ?? defaultCsrfTtlSeconds),
    ...(sessionId ? { sid: sessionId } : {}),
  };
  const payloadSegment = base64UrlEncode(JSON.stringify(claims));
  const signature = signPayloadAsSegment(payloadSegment, getDashboardSessionSecret(options.secret));

  return `${payloadSegment}.${signature}`;
}

export function verifyDashboardCsrfToken(
  token: string,
  binding: DashboardCsrfBinding,
  options: DashboardCsrfOptions = {},
) {
  const parts = token.split(".");

  if (parts.length !== 2) {
    throw invalidCsrf();
  }

  const [payloadSegment, signature] = parts;

  if (!payloadSegment || !signature) {
    throw invalidCsrf();
  }

  if (!verifySignature(payloadSegment, signature, getDashboardSessionSecret(options.secret))) {
    throw invalidCsrf();
  }

  const claims = normalizeClaims(base64UrlDecodeJson(payloadSegment));
  const expectedSessionId = normalizeOptionalString(binding.sessionId, "sessionId", 128);

  if (claims.sub !== binding.userId || claims.tenantId !== binding.tenantId) {
    throw invalidCsrf();
  }

  if (expectedSessionId && claims.sid !== expectedSessionId) {
    throw invalidCsrf();
  }

  if (claims.exp <= getUnixTime(options.now)) {
    throw new ApiError("FORBIDDEN", "CSRF token has expired.", 403);
  }

  return claims;
}

export function readDashboardCsrfToken(request: Request) {
  return request.headers.get(DASHBOARD_CSRF_HEADER_NAME)?.trim() || null;
}

export function requireDashboardCsrf(
  request: Request,
  binding: DashboardCsrfBinding,
  options: DashboardCsrfOptions = {},
) {
  if (safeMethods.has(request.method.toUpperCase())) {
    return null;
  }

  const token = readDashboardCsrfToken(request);

  if (!token) {
    throw new ApiError("FORBIDDEN", "CSRF token is required.", 403, {
      expectedHeader: DASHBOARD_CSRF_HEADER_NAME,
    });
  }

  return verifyDashboardCsrfToken(token, binding, options);
}
