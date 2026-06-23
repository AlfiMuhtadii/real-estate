import { createMediaFileResponse } from "@/lib/api/media-files";
import { ApiError, apiErrorFromUnknown, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { getDashboardMediaFileReference, parseMediaVariantName } from "@/lib/db/media";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function requireMediaAssetId(context: RouteContext) {
  const { id } = await context.params;
  const mediaAssetId = optionalUuid(id, "id");

  if (!mediaAssetId) {
    throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
  }

  return mediaAssetId;
}

export async function GET(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const mediaAssetId = await requireMediaAssetId(context);
    const variantName = parseMediaVariantName(new URL(request.url).searchParams.get("variant"));
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_READ);
    const media = await getDashboardMediaFileReference(auth.tenantId, mediaAssetId, variantName);

    if (!media) {
      throw new ApiError("MEDIA_NOT_FOUND", "Media asset was not found.", 404);
    }

    return createMediaFileResponse(media, {
      cacheControl: "private, max-age=60",
    });
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
