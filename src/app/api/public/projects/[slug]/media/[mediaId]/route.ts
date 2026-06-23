import { createMediaFileResponse } from "@/lib/api/media-files";
import { ApiError, apiErrorFromUnknown, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import { getPublicProjectMediaFileReference, parseMediaVariantName } from "@/lib/db/media";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string; mediaId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug, mediaId: rawMediaId } = await context.params;
    const mediaAssetId = optionalUuid(rawMediaId, "mediaId");

    if (!mediaAssetId) {
      throw new ApiError("VALIDATION_ERROR", "mediaId is required.", 400);
    }

    const variantName = parseMediaVariantName(new URL(request.url).searchParams.get("variant"));
    const access = await requirePublicProjectAccess(slug);
    const media = await getPublicProjectMediaFileReference(
      access.tenantId,
      access.project.id,
      mediaAssetId,
      variantName,
    );

    if (!media) {
      throw new ApiError("MEDIA_NOT_FOUND", "Media asset was not found.", 404);
    }

    return createMediaFileResponse(media, {
      cacheControl: "public, max-age=300, s-maxage=300",
    });
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
