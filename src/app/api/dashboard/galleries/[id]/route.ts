import { readJsonBody } from "@/lib/api/request";
import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import {
  deleteDashboardGallery,
  parseDashboardGalleryUpdateInput,
  updateDashboardGallery,
} from "@/lib/db/galleries";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function requireGalleryId(context: RouteContext) {
  const { id } = await context.params;
  const galleryId = optionalUuid(id, "id");

  if (!galleryId) {
    throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
  }

  return galleryId;
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const galleryId = await requireGalleryId(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.GALLERY_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardGalleryUpdateInput(await readJsonBody(request));
    const gallery = await updateDashboardGallery(auth.tenantId, auth.userId, galleryId, input, requestId);

    return apiOk({ gallery }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const galleryId = await requireGalleryId(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.GALLERY_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const gallery = await deleteDashboardGallery(auth.tenantId, auth.userId, galleryId, requestId);

    return apiOk({ gallery, deleted: true }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
