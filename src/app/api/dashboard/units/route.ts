import { readJsonBody } from "@/lib/api/request";
import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { createDashboardUnit, listDashboardUnits, parseDashboardUnitCreateInput } from "@/lib/db/units";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.UNIT_READ);
    const url = new URL(request.url);
    const projectId = optionalUuid(url.searchParams.get("projectId"), "projectId");
    const units = await listDashboardUnits(auth.tenantId, projectId);

    return apiOk({ units }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.UNIT_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardUnitCreateInput(await readJsonBody(request));
    const unit = await createDashboardUnit(auth.tenantId, auth.userId, input, requestId);

    return apiOk({ unit }, requestId, 201);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
