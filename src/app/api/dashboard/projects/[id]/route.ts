import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { readJsonBody } from "@/lib/api/request";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import {
  getDashboardProjectById,
  parseDashboardProjectUpdateInput,
  updateDashboardProject,
} from "@/lib/db/projects";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { id } = await context.params;
    const projectId = optionalUuid(id, "id");

    if (!projectId) {
      throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
    }

    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_READ);
    const project = await getDashboardProjectById(auth.tenantId, projectId);

    if (!project) {
      throw new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404);
    }

    return apiOk({ project }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { id } = await context.params;
    const projectId = optionalUuid(id, "id");

    if (!projectId) {
      throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
    }

    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardProjectUpdateInput(await readJsonBody(request));
    const project = await updateDashboardProject(auth.tenantId, auth.userId, projectId, input, requestId);

    return apiOk({ project }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
