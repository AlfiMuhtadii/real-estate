import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "DB_UNAVAILABLE"
  | "FORBIDDEN"
  | "GALLERY_NOT_FOUND"
  | "GALLERY_ITEM_NOT_FOUND"
  | "HOTSPOT_NOT_FOUND"
  | "INTERNAL_ERROR"
  | "LEAD_CREATE_FAILED"
  | "LEAD_NOT_FOUND"
  | "MEDIA_NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "PAYLOAD_TOO_LARGE"
  | "PROJECT_NOT_FOUND"
  | "RATE_LIMITED"
  | "SCENE_NOT_FOUND"
  | "TENANT_NOT_FOUND"
  | "UNAUTHORIZED"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "UNIT_NOT_FOUND"
  | "VALIDATION_ERROR";

export type ApiErrorBody = {
  code: ApiErrorCode;
  message: string;
  details?: Record<string, unknown>;
};

export type ApiEnvelope<T> =
  | {
      ok: true;
      data: T;
      error: null;
      requestId: string;
    }
  | {
      ok: false;
      data: null;
      error: ApiErrorBody;
      requestId: string;
    };

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: Record<string, unknown> | undefined;

  constructor(
    code: ApiErrorCode,
    message: string,
    status = 500,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function createRequestId() {
  return crypto.randomUUID();
}

export function createOkEnvelope<T>(data: T, requestId: string): ApiEnvelope<T> {
  return {
    ok: true,
    data,
    error: null,
    requestId,
  };
}

export function createErrorEnvelope(error: ApiErrorBody, requestId: string): ApiEnvelope<null> {
  return {
    ok: false,
    data: null,
    error,
    requestId,
  };
}

export function apiOk<T>(data: T, requestId: string, status = 200) {
  return NextResponse.json(createOkEnvelope(data, requestId), { status });
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  requestId: string,
  status = 500,
  details?: Record<string, unknown>,
) {
  const error = details === undefined ? { code, message } : { code, message, details };

  return NextResponse.json(createErrorEnvelope(error, requestId), { status });
}

export function apiErrorFromUnknown(error: unknown, requestId: string) {
  if (error instanceof ApiError) {
    return apiError(error.code, error.message, requestId, error.status, error.details);
  }

  return apiError("INTERNAL_ERROR", "Unexpected server error.", requestId, 500);
}
