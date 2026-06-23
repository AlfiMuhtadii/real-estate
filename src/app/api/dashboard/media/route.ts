import type { Prisma } from "@prisma/client";
import {
  getOptionalFormJsonObject,
  getOptionalFormString,
  getRequiredFormFile,
  readMultipartFormData,
} from "@/lib/api/uploads";
import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requireDashboardCsrf } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { createDashboardMediaAsset, listDashboardMediaAssets } from "@/lib/db/media";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";
import { normalizeMediaVisibilityMetadata } from "@/lib/security/media-visibility";
import { DASHBOARD_UPLOAD_MAX_BYTES, validateDashboardUploadFile } from "@/lib/security/uploads";
import { createStorageAdapter } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.PROJECT_READ);

    const { searchParams } = new URL(request.url);
    const projectId = optionalUuid(searchParams.get("projectId"), "projectId");

    const media = await listDashboardMediaAssets(auth.tenantId, projectId);

    return apiOk({ media }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}

function buildUploadMetadata(file: File, metadata: Prisma.InputJsonObject | null): Prisma.InputJsonObject {
  return normalizeMediaVisibilityMetadata({
    ...(metadata ?? {}),
    originalFileName: file.name,
    optimizationStatus: "pending",
    source: "dashboard_upload",
  });
}

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAccess(request, DASHBOARD_PERMISSIONS.MEDIA_WRITE);
    requireDashboardCsrf(request, {
      userId: auth.userId,
      tenantId: auth.tenantId,
      sessionId: auth.sessionId,
    });

    const formData = await readMultipartFormData(request, DASHBOARD_UPLOAD_MAX_BYTES);
    const file = getRequiredFormFile(formData, "file");
    const upload = validateDashboardUploadFile({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
    const projectId = optionalUuid(getOptionalFormString(formData, "projectId", 64), "projectId");
    const title = getOptionalFormString(formData, "title", 160);
    const altText = getOptionalFormString(formData, "altText", 300);
    const metadata = getOptionalFormJsonObject(formData, "metadata");
    const storage = createStorageAdapter();
    const storedObject = await storage.putObject({
      tenantId: auth.tenantId,
      projectId,
      fileName: upload.fileName,
      mimeType: upload.mimeType,
      data: new Uint8Array(await file.arrayBuffer()),
    });

    try {
      const media = await createDashboardMediaAsset(
        auth.tenantId,
        auth.userId,
        {
          projectId,
          type: upload.type,
          provider: storedObject.provider,
          storageKey: storedObject.storageKey,
          url: storedObject.url,
          mimeType: storedObject.mimeType,
          title,
          altText,
          sizeBytes: storedObject.sizeBytes,
          metadata: buildUploadMetadata(file, metadata),
        },
        requestId,
      );

      return apiOk({ media }, requestId, 201);
    } catch (error) {
      await storage.deleteObject(storedObject.storageKey).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
