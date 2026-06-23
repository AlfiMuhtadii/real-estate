import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { parseDashboardUnitUpdateInput, updateDashboardUnit } from "@/lib/db/units";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { id } = await context.params;
    const unitId = optionalUuid(id, "id");

    if (!unitId) {
      throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
    }

    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.UNIT_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardUnitUpdateInput(await readJsonBody(request));
    const unit = await updateDashboardUnit(auth.tenantId, auth.userId, unitId, input, requestId);

    return apiOk({ unit }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
