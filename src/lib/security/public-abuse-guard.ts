import { ApiError } from "@/lib/api/response";
import { asObject, type JsonObject } from "@/lib/api/validation";

type PublicRateLimitOptions = {
  namespace: string;
  max: number;
  windowMs: number;
};

export type PublicJsonBodyGuardOptions = {
  maxBytes: number;
  honeypotFields?: readonly string[];
  rateLimit?: PublicRateLimitOptions;
  now?: () => number;
};

type RateBucket = {
  count: number;
  resetAt: number;
};

const rateBuckets = new Map<string, RateBucket>();
const textEncoder = new TextEncoder();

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

function assertContentLength(request: Request, maxBytes: number) {
  const rawContentLength = request.headers.get("content-length");

  if (!rawContentLength) {
    return;
  }

  const contentLength = Number(rawContentLength);

  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413, {
      maxBytes,
    });
  }
}

function assertRateLimit(request: Request, rateLimit: PublicRateLimitOptions | undefined, now: () => number) {
  if (!rateLimit) {
    return;
  }

  // TODO: Replace this local in-memory limiter with Redis, durable storage, or edge-provider rate limiting.
  const currentTime = now();
  const path = new URL(request.url).pathname;
  const key = `${rateLimit.namespace}:${path}:${clientIdentifier(request)}`;
  const existing = rateBuckets.get(key);

  if (!existing || existing.resetAt <= currentTime) {
    rateBuckets.set(key, { count: 1, resetAt: currentTime + rateLimit.windowMs });
    return;
  }

  if (existing.count >= rateLimit.max) {
    throw new ApiError("RATE_LIMITED", "Too many requests. Please try again later.", 429, {
      retryAfterMs: existing.resetAt - currentTime,
    });
  }

  existing.count += 1;
}

function assertPayloadSize(rawBody: string, maxBytes: number) {
  const bodyBytes = textEncoder.encode(rawBody).byteLength;

  if (bodyBytes > maxBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Request body is too large.", 413, {
      maxBytes,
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

function assertHoneypot(body: JsonObject, honeypotFields: readonly string[] | undefined) {
  for (const fieldName of honeypotFields ?? []) {
    const value = body[fieldName];

    if (value === undefined || value === null || value === "") {
      continue;
    }

    if (typeof value === "string" && value.trim().length === 0) {
      continue;
    }

    throw new ApiError("VALIDATION_ERROR", "Request was rejected.", 400, {
      field: fieldName,
    });
  }
}

export async function readGuardedPublicJsonBody(
  request: Request,
  options: PublicJsonBodyGuardOptions,
): Promise<JsonObject> {
  assertJsonContentType(request);
  assertContentLength(request, options.maxBytes);
  assertRateLimit(request, options.rateLimit, options.now ?? Date.now);

  const rawBody = await request.text();
  assertPayloadSize(rawBody, options.maxBytes);

  const body = asObject(parseJsonBody(rawBody));
  assertHoneypot(body, options.honeypotFields);

  return body;
}

export function resetPublicAbuseGuardForTests() {
  rateBuckets.clear();
}
