import type { Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";

export const MEDIA_VISIBILITY = {
  PUBLIC: "public",
  PRIVATE: "private",
} as const;

export type MediaVisibility = (typeof MEDIA_VISIBILITY)[keyof typeof MEDIA_VISIBILITY];

const allowedMediaVisibilities = Object.values(MEDIA_VISIBILITY);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseMediaVisibility(value: unknown, fieldName = "metadata.visibility"): MediaVisibility {
  if (typeof value !== "string") {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be public or private.`, 400, {
      allowed: allowedMediaVisibilities,
    });
  }

  const normalized = value.trim().toLowerCase();

  if (!allowedMediaVisibilities.includes(normalized as MediaVisibility)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be public or private.`, 400, {
      allowed: allowedMediaVisibilities,
    });
  }

  return normalized as MediaVisibility;
}

export function getMediaVisibility(
  metadata: Prisma.JsonValue | Prisma.InputJsonValue | null | undefined,
  defaultVisibility: MediaVisibility = MEDIA_VISIBILITY.PRIVATE,
): MediaVisibility {
  if (!isRecord(metadata) || !Object.prototype.hasOwnProperty.call(metadata, "visibility")) {
    return defaultVisibility;
  }

  const metadataRecord: Record<string, unknown> = metadata;
  const visibility = metadataRecord.visibility;

  if (visibility === null || visibility === undefined || visibility === "") {
    return defaultVisibility;
  }

  return parseMediaVisibility(visibility);
}

export function normalizeMediaVisibilityMetadata(
  metadata: Prisma.InputJsonObject | null | undefined,
  defaultVisibility: MediaVisibility = MEDIA_VISIBILITY.PRIVATE,
): Prisma.InputJsonObject {
  const normalized = {
    ...(metadata ?? {}),
  };

  normalized.visibility = getMediaVisibility(normalized, defaultVisibility);

  return normalized;
}

export function isPublicMediaMetadata(metadata: Prisma.JsonValue | null | undefined) {
  return getMediaVisibility(metadata) === MEDIA_VISIBILITY.PUBLIC;
}
