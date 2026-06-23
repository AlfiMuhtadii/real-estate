import { readJsonBody } from "@/lib/api/request";
import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import {
  deleteDashboardHotspot,
  parseDashboardHotspotUpdateInput,
  updateDashboardHotspot,
} from "@/lib/db/hotspots";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function requireHotspotId(context: RouteContext) {
  const { id } = await context.params;
  const hotspotId = optionalUuid(id, "id");

  if (!hotspotId) {
    throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
  }

  return hotspotId;
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const hotspotId = await requireHotspotId(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.SCENE_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardHotspotUpdateInput(await readJsonBody(request));
    const hotspot = await updateDashboardHotspot(auth.tenantId, auth.userId, hotspotId, input, requestId);

    return apiOk({ hotspot }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const hotspotId = await requireHotspotId(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.SCENE_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const hotspot = await deleteDashboardHotspot(auth.tenantId, auth.userId, hotspotId, requestId);

    return apiOk({ hotspot, deleted: true }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
