import { ApiError } from "@/lib/api/response";

export type JsonObject = Record<string, unknown>;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function asObject(value: unknown, fieldName = "body"): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an object.`, 400);
  }

  return value as JsonObject;
}

export function optionalObject(value: unknown, fieldName: string): JsonObject | null {
  if (value === undefined || value === null) {
    return null;
  }

  return asObject(value, fieldName);
}

export function requiredString(value: unknown, fieldName: string, maxLength = 255) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  const normalized = value.trim();

  if (normalized.length > maxLength) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is too long.`, 400);
  }

  return normalized;
}

export function requiredSlug(value: unknown, fieldName: string, maxLength = 120) {
  const normalized = requiredString(value, fieldName, maxLength).toLowerCase();

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a URL-safe slug.`, 400);
  }

  return normalized;
}

export function optionalString(value: unknown, fieldName: string, maxLength = 1000) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a string.`, 400);
  }

  const normalized = value.trim();

  if (normalized.length > maxLength) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is too long.`, 400);
  }

  return normalized.length > 0 ? normalized : null;
}

export function optionalBoolean(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "boolean") {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a boolean.`, 400);
  }

  return value;
}

export function optionalUuid(value: unknown, fieldName: string) {
  const normalized = optionalString(value, fieldName, 64);

  if (!normalized) {
    return null;
  }

  if (!uuidPattern.test(normalized)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a UUID.`, 400);
  }

  return normalized;
}

export function optionalUuidArray(value: unknown, fieldName: string) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an array.`, 400);
  }

  return value
    .map((item, index) => optionalUuid(item, `${fieldName}[${index}]`))
    .filter((item): item is string => Boolean(item));
}

export function normalizeEmail(value: unknown, fieldName: string) {
  const normalized = optionalString(value, fieldName, 320);

  if (!normalized) {
    return null;
  }

  const email = normalized.toLowerCase();

  if (!email.includes("@")) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a valid email.`, 400);
  }

  return email;
}

export function normalizePhone(value: unknown, fieldName: string) {
  const normalized = optionalString(value, fieldName, 40);

  if (!normalized) {
    return null;
  }

  const phone = normalized.replace(/[^\d+]/g, "");

  if (phone.length < 8) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a valid phone number.`, 400);
  }

  return phone;
}
