import { readJsonBody } from "@/lib/api/request";
import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { createDashboardGallery, listDashboardGalleries, parseDashboardGalleryCreateInput } from "@/lib/db/galleries";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";
import { optionalUuid } from "@/lib/api/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_READ);

    const { searchParams } = new URL(request.url);
    const projectId = optionalUuid(searchParams.get("projectId"), "projectId");

    if (!projectId) {
      throw new ApiError("VALIDATION_ERROR", "projectId query parameter is required.", 400);
    }

    const galleries = await listDashboardGalleries(auth.tenantId, projectId);

    return apiOk({ galleries }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.GALLERY_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardGalleryCreateInput(await readJsonBody(request));
    const gallery = await createDashboardGallery(auth.tenantId, auth.userId, input, requestId);

    return apiOk({ gallery }, requestId, 201);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
