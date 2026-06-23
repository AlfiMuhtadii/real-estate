import { readJsonBody } from "@/lib/api/request";
import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { createDashboardProject, listDashboardProjects, parseDashboardProjectCreateInput } from "@/lib/db/projects";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_READ);
    const projects = await listDashboardProjects(auth.tenantId);

    return apiOk({ projects }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardProjectCreateInput(await readJsonBody(request));
    const project = await createDashboardProject(auth.tenantId, auth.userId, input, requestId);

    return apiOk({ project }, requestId, 201);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
