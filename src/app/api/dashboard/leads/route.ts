import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { listDashboardLeads } from "@/lib/db/leads";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.LEAD_READ);
    const leads = await listDashboardLeads(auth.tenantId);

    return apiOk({ leads }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
