import { optionalJsonObject } from "@/lib/api/json";
import { ApiError } from "@/lib/api/response";
import { optionalString } from "@/lib/api/validation";

function parseContentLength(value: string | null) {
  if (!value) {
    return null;
  }

  const contentLength = Number(value);

  if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
    throw new ApiError("BAD_REQUEST", "Content-Length header is invalid.", 400);
  }

  return contentLength;
}

export async function readMultipartFormData(request: Request, maxBytes: number) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";

  if (!contentType.startsWith("multipart/form-data")) {
    throw new ApiError("UNSUPPORTED_MEDIA_TYPE", "Request must use multipart/form-data.", 415);
  }

  const contentLength = parseContentLength(request.headers.get("content-length"));

  if (contentLength !== null && contentLength > maxBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Request body exceeds the dashboard upload limit.", 413, {
      maxBytes,
    });
  }

  try {
    return await request.formData();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid multipart/form-data.", 400);
  }
}

export function getOptionalFormString(formData: FormData, fieldName: string, maxLength = 1000) {
  return optionalString(formData.get(fieldName), fieldName, maxLength);
}

export function getOptionalFormJsonObject(formData: FormData, fieldName: string, maxLength = 5000) {
  const rawValue = getOptionalFormString(formData, fieldName, maxLength);

  if (!rawValue) {
    return null;
  }

  try {
    return optionalJsonObject(JSON.parse(rawValue), fieldName);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ApiError("BAD_REQUEST", `${fieldName} must be valid JSON.`, 400);
    }

    throw error;
  }
}

export function getRequiredFormFile(formData: FormData, fieldName: string) {
  const value = formData.get(fieldName);

  if (
    !value ||
    typeof value !== "object" ||
    !("arrayBuffer" in value) ||
    !("name" in value) ||
    !("type" in value) ||
    !("size" in value)
  ) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} file is required.`, 400);
  }

  return value as File;
}
