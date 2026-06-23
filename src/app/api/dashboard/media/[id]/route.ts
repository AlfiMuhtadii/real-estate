import { readJsonBody } from "@/lib/api/request";
import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { parseDashboardMediaAssetUpdateInput, updateDashboardMediaAsset } from "@/lib/db/media";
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

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const mediaAssetId = await requireMediaAssetId(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.MEDIA_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardMediaAssetUpdateInput(await readJsonBody(request));
    const media = await updateDashboardMediaAsset(auth.tenantId, auth.userId, mediaAssetId, input, requestId);

    return apiOk({ media }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
