import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { parseDashboardLeadStatusUpdateInput, updateDashboardLeadStatus } from "@/lib/db/leads";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { id } = await context.params;
    const leadId = optionalUuid(id, "id");

    if (!leadId) {
      throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
    }

    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.LEAD_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardLeadStatusUpdateInput(await readJsonBody(request));
    const lead = await updateDashboardLeadStatus(auth.tenantId, auth.userId, leadId, input, requestId);

    return apiOk({ lead }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
