import { MediaAssetType } from "@prisma/client";
import { ApiError } from "@/lib/api/response";

export const DASHBOARD_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

export const DASHBOARD_UPLOAD_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "application/pdf",
  "video/mp4",
  "video/webm",
] as const;

const allowedMimeTypes = new Set<string>(DASHBOARD_UPLOAD_ALLOWED_MIME_TYPES);

export type DashboardUploadDescriptor = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export type ValidatedDashboardUpload = DashboardUploadDescriptor & {
  type: MediaAssetType;
};

export function inferDashboardMediaAssetType(mimeType: string, fileName: string) {
  const normalizedMimeType = mimeType.toLowerCase();
  const normalizedFileName = fileName.toLowerCase();

  if (normalizedMimeType.startsWith("image/")) {
    if (normalizedFileName.includes("floorplan") || normalizedFileName.includes("floor-plan")) {
      return MediaAssetType.FLOORPLAN;
    }

    if (normalizedFileName.includes("siteplan") || normalizedFileName.includes("site-plan")) {
      return MediaAssetType.SITEPLAN;
    }

    if (normalizedFileName.includes("logo")) {
      return MediaAssetType.LOGO;
    }

    return MediaAssetType.IMAGE;
  }

  if (normalizedMimeType.startsWith("video/")) {
    return MediaAssetType.VIDEO;
  }

  if (normalizedMimeType === "application/pdf") {
    if (normalizedFileName.includes("floorplan") || normalizedFileName.includes("floor-plan")) {
      return MediaAssetType.FLOORPLAN;
    }

    if (normalizedFileName.includes("siteplan") || normalizedFileName.includes("site-plan")) {
      return MediaAssetType.SITEPLAN;
    }

    return MediaAssetType.DOCUMENT;
  }

  return MediaAssetType.OTHER;
}

export function validateDashboardUploadFile(
  descriptor: DashboardUploadDescriptor,
  maxBytes = DASHBOARD_UPLOAD_MAX_BYTES,
): ValidatedDashboardUpload {
  const fileName = descriptor.fileName.trim();
  const mimeType = descriptor.mimeType.trim().toLowerCase();

  if (!fileName) {
    throw new ApiError("VALIDATION_ERROR", "file name is required.", 400);
  }

  if (!Number.isSafeInteger(descriptor.sizeBytes) || descriptor.sizeBytes <= 0) {
    throw new ApiError("VALIDATION_ERROR", "file must not be empty.", 400);
  }

  if (descriptor.sizeBytes > maxBytes) {
    throw new ApiError("PAYLOAD_TOO_LARGE", "Uploaded file exceeds the dashboard upload limit.", 413, {
      maxBytes,
    });
  }

  if (!allowedMimeTypes.has(mimeType)) {
    throw new ApiError("UNSUPPORTED_MEDIA_TYPE", "Uploaded file type is not supported.", 415, {
      allowedMimeTypes: DASHBOARD_UPLOAD_ALLOWED_MIME_TYPES,
    });
  }

  return {
    fileName,
    mimeType,
    sizeBytes: descriptor.sizeBytes,
    type: inferDashboardMediaAssetType(mimeType, fileName),
  };
}
