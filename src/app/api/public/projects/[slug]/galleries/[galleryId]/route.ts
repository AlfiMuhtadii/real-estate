import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import { getPublicProjectGalleryById } from "@/lib/db/galleries";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string; galleryId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug, galleryId: rawGalleryId } = await context.params;
    const galleryId = optionalUuid(rawGalleryId, "galleryId");

    if (!galleryId) {
      throw new ApiError("VALIDATION_ERROR", "galleryId is required.", 400);
    }

    const access = await requirePublicProjectAccess(slug);
    const gallery = await getPublicProjectGalleryById(access.tenantId, access.project.id, galleryId, slug);

    if (!gallery) {
      throw new ApiError("GALLERY_NOT_FOUND", "Gallery was not found.", 404);
    }

    return apiOk({ gallery }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
