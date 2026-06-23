import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";

function cloneJson(value: unknown, fieldName: string): Prisma.InputJsonValue {
  const serialized = JSON.stringify(value);

  if (serialized === undefined) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be JSON serializable.`, 400);
  }

  return JSON.parse(serialized) as Prisma.InputJsonValue;
}

export function requiredJsonObject(value: unknown, fieldName: string): Prisma.InputJsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an object.`, 400);
  }

  return cloneJson(value, fieldName) as Prisma.InputJsonObject;
}

export function optionalJsonObject(value: unknown, fieldName: string): Prisma.InputJsonObject | null {
  if (value === undefined || value === null) {
    return null;
  }

  return requiredJsonObject(value, fieldName);
}

export function requiredJsonObjectOrArray(value: unknown, fieldName: string): Prisma.InputJsonValue {
  if (!value || typeof value !== "object") {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an object or array.`, 400);
  }

  return cloneJson(value, fieldName);
}
