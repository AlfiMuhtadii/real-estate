import { requestJson } from "@/lib/api/client/http";
import type { PublicGalleryDetailDto } from "@/lib/api/client/types";

export async function fetchGalleryDetail(
  slug: string,
  galleryId: string,
): Promise<PublicGalleryDetailDto> {
  const data = await requestJson<{ gallery: PublicGalleryDetailDto }>(
    `/api/public/projects/${encodeURIComponent(slug)}/galleries/${encodeURIComponent(galleryId)}`,
  );
  return data.gallery;
}
