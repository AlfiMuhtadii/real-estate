import { readJsonBody } from "@/lib/api/request";
import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import {
  deleteDashboardGalleryItem,
  parseDashboardGalleryItemUpdateInput,
  updateDashboardGalleryItem,
} from "@/lib/db/galleries";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string; itemId: string }>;
};

async function requireGalleryItemIds(context: RouteContext) {
  const { id, itemId: rawItemId } = await context.params;
  const galleryId = optionalUuid(id, "id");
  const itemId = optionalUuid(rawItemId, "itemId");

  if (!galleryId) {
    throw new ApiError("VALIDATION_ERROR", "id is required.", 400);
  }

  if (!itemId) {
    throw new ApiError("VALIDATION_ERROR", "itemId is required.", 400);
  }

  return { galleryId, itemId };
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { galleryId, itemId } = await requireGalleryItemIds(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.GALLERY_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const input = parseDashboardGalleryItemUpdateInput(await readJsonBody(request));
    const item = await updateDashboardGalleryItem(auth.tenantId, auth.userId, galleryId, itemId, input, requestId);

    return apiOk({ item }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { galleryId, itemId } = await requireGalleryItemIds(context);
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.GALLERY_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const item = await deleteDashboardGalleryItem(auth.tenantId, auth.userId, galleryId, itemId, requestId);

    return apiOk({ item, deleted: true }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
