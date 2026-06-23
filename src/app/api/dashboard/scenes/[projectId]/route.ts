import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { readJsonBody } from "@/lib/api/request";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import {
  getScenePayloadByProjectId,
  parseDashboardSceneConfigUpdateInput,
  updateDashboardSceneConfig,
} from "@/lib/db/scenes";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { projectId: rawProjectId } = await context.params;
    const projectId = optionalUuid(rawProjectId, "projectId");

    if (!projectId) {
      throw new ApiError("VALIDATION_ERROR", "projectId is required.", 400);
    }

    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.SCENE_READ);
    const scene = await getScenePayloadByProjectId(auth.tenantId, projectId);

    if (!scene) {
      throw new ApiError("SCENE_NOT_FOUND", "Scene was not found.", 404);
    }

    return apiOk(scene, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { projectId: rawProjectId } = await context.params;
    const projectId = optionalUuid(rawProjectId, "projectId");

    if (!projectId) {
      throw new ApiError("VALIDATION_ERROR", "projectId is required.", 400);
    }

    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.SCENE_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardSceneConfigUpdateInput(await readJsonBody(request));
    const scene = await updateDashboardSceneConfig(auth.tenantId, auth.userId, projectId, input, requestId);

    return apiOk(scene, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
