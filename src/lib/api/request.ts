import { ApiError } from "@/lib/api/response";
import type { RequestMetadata } from "@/lib/db/events";

export async function readJsonBody(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON.", 400);
  }
}

export function getRequestMetadata(request: Request, requestId: string): RequestMetadata {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const ipAddress = forwardedFor?.split(",")[0]?.trim() ?? null;

  return {
    requestId,
    ipAddress,
    userAgent: request.headers.get("user-agent"),
  };
}
