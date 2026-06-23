import { MediaStorageProvider } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import type { MediaFileReference } from "@/lib/db/media";
import { createStorageAdapter } from "@/lib/storage";

export type MediaFileResponseOptions = {
  cacheControl: string;
};

export async function createMediaFileResponse(
  media: MediaFileReference,
  options: MediaFileResponseOptions,
) {
  if (media.provider !== MediaStorageProvider.LOCAL) {
    throw new ApiError("INTERNAL_ERROR", "Only local media proxy reads are enabled for MVP.", 500);
  }

  const bytes = await createStorageAdapter().getObject(media.storageKey);
  const mimeType = media.mimeType ?? "application/octet-stream";
  const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

  return new Response(body, {
    status: 200,
    headers: {
      "cache-control": options.cacheControl,
      "content-length": String(bytes.byteLength),
      "content-type": mimeType,
      "x-content-type-options": "nosniff",
    },
  });
}
