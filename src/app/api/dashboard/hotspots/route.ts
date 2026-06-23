import { readJsonBody } from "@/lib/api/request";
import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { createDashboardHotspot, parseDashboardHotspotCreateInput } from "@/lib/db/hotspots";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.SCENE_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardHotspotCreateInput(await readJsonBody(request));
    const hotspot = await createDashboardHotspot(auth.tenantId, auth.userId, input, requestId);

    return apiOk({ hotspot }, requestId, 201);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
