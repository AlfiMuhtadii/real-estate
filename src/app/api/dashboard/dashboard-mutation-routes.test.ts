import { LeadStatus, MediaAssetType, MediaStorageProvider, ProjectStatus } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { DASHBOARD_CSRF_HEADER_NAME, createDashboardCsrfToken } from "@/lib/auth/csrf";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { createDashboardProject, parseDashboardProjectCreateInput } from "@/lib/db/projects";
import { parseDashboardLeadStatusUpdateInput, updateDashboardLeadStatus } from "@/lib/db/leads";
import { parseDashboardSceneConfigUpdateInput, updateDashboardSceneConfig } from "@/lib/db/scenes";
import {
  createDashboardHotspot,
  deleteDashboardHotspot,
  parseDashboardHotspotCreateInput,
} from "@/lib/db/hotspots";
import {
  attachDashboardGalleryItem,
  createDashboardGallery,
  parseDashboardGalleryCreateInput,
  parseDashboardGalleryItemCreateInput,
} from "@/lib/db/galleries";
import {
  createDashboardMediaAsset,
  parseDashboardMediaAssetUpdateInput,
  updateDashboardMediaAsset,
} from "@/lib/db/media";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";
import { DELETE as deleteDashboardHotspotRoute } from "./hotspots/[id]/route";
import { POST as postDashboardHotspot } from "./hotspots/route";
import { POST as postDashboardGalleryItem } from "./galleries/[id]/items/route";
import { POST as postDashboardGallery } from "./galleries/route";
import { PATCH as patchDashboardMedia } from "./media/[id]/route";
import { POST as postDashboardMedia } from "./media/route";
import { POST as postDashboardProject } from "./projects/route";
import { PATCH as patchDashboardLeadStatus } from "./leads/[id]/status/route";
import { PATCH as patchDashboardScene } from "./scenes/[projectId]/route";
import { beforeEach, describe, expect, it, vi } from "vitest";

const storageMocks = vi.hoisted(() => ({
  createStorageAdapter: vi.fn(),
  deleteObject: vi.fn(),
  putObject: vi.fn(),
}));

vi.mock("@/lib/auth/dashboard-auth", () => ({
  requireDashboardAccess: vi.fn(),
}));

vi.mock("@/lib/db/projects", () => ({
  createDashboardProject: vi.fn(),
  listDashboardProjects: vi.fn(),
  parseDashboardProjectCreateInput: vi.fn(),
}));

vi.mock("@/lib/db/leads", () => ({
  parseDashboardLeadStatusUpdateInput: vi.fn(),
  updateDashboardLeadStatus: vi.fn(),
}));

vi.mock("@/lib/db/scenes", () => ({
  getScenePayloadByProjectId: vi.fn(),
  parseDashboardSceneConfigUpdateInput: vi.fn(),
  updateDashboardSceneConfig: vi.fn(),
}));

vi.mock("@/lib/db/hotspots", () => ({
  createDashboardHotspot: vi.fn(),
  deleteDashboardHotspot: vi.fn(),
  parseDashboardHotspotCreateInput: vi.fn(),
}));

vi.mock("@/lib/db/galleries", () => ({
  attachDashboardGalleryItem: vi.fn(),
  createDashboardGallery: vi.fn(),
  parseDashboardGalleryCreateInput: vi.fn(),
  parseDashboardGalleryItemCreateInput: vi.fn(),
}));

vi.mock("@/lib/db/media", () => ({
  createDashboardMediaAsset: vi.fn(),
  parseDashboardMediaAssetUpdateInput: vi.fn(),
  updateDashboardMediaAsset: vi.fn(),
}));

vi.mock("@/lib/storage", () => ({
  createStorageAdapter: storageMocks.createStorageAdapter,
}));

const authContext = {
  tenantId: "tenant_1",
  tenantSlug: "demo",
  tenantName: "Demo Tenant",
  userId: "user_1",
  userEmail: "admin@example.test",
  userName: "Admin",
  tenantUserId: "tenant_user_1",
  roleId: "role_1",
  roleSlug: "owner",
  roleName: "Owner",
  permissionKeys: [] as string[],
  authSource: "signed_session" as const,
  sessionId: "session_1",
  sessionIssuedAt: 1,
  sessionExpiresAt: 2,
};

const leadId = "10000000-0000-4000-8000-000000000901";
const projectId = "10000000-0000-4000-8000-000000000101";
const hotspotId = "10000000-0000-4000-8000-000000000801";
const galleryId = "10000000-0000-4000-8000-000000001201";
const galleryItemId = "10000000-0000-4000-8000-000000001301";
const mediaAssetId = "10000000-0000-4000-8000-000000001101";

const mockedRequireDashboardAccess = vi.mocked(requireDashboardAccess);
const mockedParseProjectInput = vi.mocked(parseDashboardProjectCreateInput);
const mockedCreateProject = vi.mocked(createDashboardProject);
const mockedParseLeadStatusInput = vi.mocked(parseDashboardLeadStatusUpdateInput);
const mockedUpdateLeadStatus = vi.mocked(updateDashboardLeadStatus);
const mockedParseSceneInput = vi.mocked(parseDashboardSceneConfigUpdateInput);
const mockedUpdateScene = vi.mocked(updateDashboardSceneConfig);
const mockedParseHotspotInput = vi.mocked(parseDashboardHotspotCreateInput);
const mockedCreateHotspot = vi.mocked(createDashboardHotspot);
const mockedDeleteHotspot = vi.mocked(deleteDashboardHotspot);
const mockedParseGalleryInput = vi.mocked(parseDashboardGalleryCreateInput);
const mockedCreateGallery = vi.mocked(createDashboardGallery);
const mockedParseGalleryItemInput = vi.mocked(parseDashboardGalleryItemCreateInput);
const mockedAttachGalleryItem = vi.mocked(attachDashboardGalleryItem);
const mockedCreateMedia = vi.mocked(createDashboardMediaAsset);
const mockedParseMediaInput = vi.mocked(parseDashboardMediaAssetUpdateInput);
const mockedUpdateMedia = vi.mocked(updateDashboardMediaAsset);

function csrfToken() {
  return createDashboardCsrfToken({
    userId: authContext.userId,
    tenantId: authContext.tenantId,
    sessionId: authContext.sessionId,
  });
}

function jsonRequest(url: string, body: unknown, csrf: string | null = csrfToken(), method = "POST") {
  return new Request(`https://example.test${url}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(csrf ? { [DASHBOARD_CSRF_HEADER_NAME]: csrf } : {}),
    },
    body: JSON.stringify(body),
  });
}

function multipartRequest(url: string, formData: FormData, csrf: string | null = csrfToken()) {
  return new Request(`https://example.test${url}`, {
    method: "POST",
    headers: {
      ...(csrf ? { [DASHBOARD_CSRF_HEADER_NAME]: csrf } : {}),
    },
    body: formData,
  });
}

function mediaUploadForm(file = new File([new Uint8Array([1, 2, 3])], "hero.jpg", { type: "image/jpeg" })) {
  const formData = new FormData();

  formData.set("file", file);
  formData.set("projectId", projectId);
  formData.set("title", "Hero");
  formData.set("metadata", JSON.stringify({ usage: "gallery" }));

  return formData;
}

async function expectError(response: Response, status: number, code: string) {
  expect(response.status).toBe(status);
  const body = await response.json();
  expect(body).toEqual(
    expect.objectContaining({
      ok: false,
      data: null,
      error: expect.objectContaining({ code }),
      requestId: expect.any(String),
    }),
  );
  return body;
}

describe("dashboard mutation routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedRequireDashboardAccess.mockResolvedValue(authContext);
    storageMocks.createStorageAdapter.mockReturnValue({
      deleteObject: storageMocks.deleteObject,
      putObject: storageMocks.putObject,
    });
    storageMocks.deleteObject.mockResolvedValue(undefined);
    storageMocks.putObject.mockResolvedValue({
      provider: MediaStorageProvider.LOCAL,
      storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
      url: "/uploads/local/tenants/tenant_1/projects/project_1/hero.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 3,
    });
  });

  it("protects project creation with write RBAC and CSRF", async () => {
    const parsedInput = {
      name: "Sky Villa",
      slug: "sky-villa",
      status: ProjectStatus.DRAFT,
      shortDescription: null,
      longDescription: null,
      locationName: null,
      city: null,
      country: "Indonesia",
      currency: "IDR",
      brandName: null,
    };
    mockedParseProjectInput.mockReturnValue(parsedInput);
    mockedCreateProject.mockResolvedValue({
      id: "project_1",
      ...parsedInput,
      publishedAt: null,
      createdAt: new Date("2026-06-21T00:00:00.000Z"),
      updatedAt: new Date("2026-06-21T00:00:00.000Z"),
    });

    const response = await postDashboardProject(jsonRequest("/api/dashboard/projects", { name: "Sky Villa" }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toEqual(
      expect.objectContaining({
        ok: true,
        data: { project: expect.objectContaining({ id: "project_1" }) },
        error: null,
        requestId: expect.any(String),
      }),
    );
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.PROJECT_WRITE,
    );
    expect(mockedCreateProject).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      parsedInput,
      expect.any(String),
    );
  });

  it("rejects gallery creation when dashboard auth is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("UNAUTHORIZED", "Dashboard authentication is required.", 401),
    );

    const response = await postDashboardGallery(
      jsonRequest("/api/dashboard/galleries", { projectId, title: "Showroom", slug: "showroom" }),
    );

    await expectError(response, 401, "UNAUTHORIZED");
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.GALLERY_WRITE,
    );
    expect(mockedParseGalleryInput).not.toHaveBeenCalled();
    expect(mockedCreateGallery).not.toHaveBeenCalled();
  });

  it("rejects gallery creation when gallery write permission is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
        requiredPermission: DASHBOARD_PERMISSIONS.GALLERY_WRITE,
      }),
    );

    const response = await postDashboardGallery(
      jsonRequest("/api/dashboard/galleries", { projectId, title: "Showroom", slug: "showroom" }),
    );
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.details).toEqual({ requiredPermission: DASHBOARD_PERMISSIONS.GALLERY_WRITE });
    expect(mockedParseGalleryInput).not.toHaveBeenCalled();
    expect(mockedCreateGallery).not.toHaveBeenCalled();
  });

  it("rejects gallery creation before parsing or mutating when CSRF is missing", async () => {
    const response = await postDashboardGallery(
      jsonRequest("/api/dashboard/galleries", { projectId, title: "Showroom", slug: "showroom" }, null),
    );
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.message).toBe("CSRF token is required.");
    expect(mockedParseGalleryInput).not.toHaveBeenCalled();
    expect(mockedCreateGallery).not.toHaveBeenCalled();
  });

  it("creates a protected gallery with gallery write RBAC and CSRF", async () => {
    const parsedInput = {
      projectId,
      title: "Showroom",
      slug: "showroom",
      description: null,
    };
    mockedParseGalleryInput.mockReturnValue(parsedInput);
    mockedCreateGallery.mockResolvedValue({
      id: galleryId,
      projectId,
      title: "Showroom",
      slug: "showroom",
      description: null,
      createdAt: new Date("2026-06-22T00:00:00.000Z"),
      updatedAt: new Date("2026-06-22T00:00:00.000Z"),
      items: [],
    });

    const response = await postDashboardGallery(
      jsonRequest("/api/dashboard/galleries", { projectId, title: "Showroom", slug: "showroom" }),
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.gallery.id).toBe(galleryId);
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.GALLERY_WRITE,
    );
    expect(mockedCreateGallery).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      parsedInput,
      expect.any(String),
    );
  });

  it("attaches gallery items through a protected gallery write route", async () => {
    const parsedInput = {
      mediaAssetId,
      title: "Grand Living",
      caption: null,
      sortOrder: 3,
    };
    mockedParseGalleryItemInput.mockReturnValue(parsedInput);
    mockedAttachGalleryItem.mockResolvedValue({
      id: galleryItemId,
      galleryId,
      mediaAssetId,
      title: "Grand Living",
      caption: null,
      sortOrder: 3,
      createdAt: new Date("2026-06-22T00:00:00.000Z"),
      updatedAt: new Date("2026-06-22T00:00:00.000Z"),
      mediaAsset: {
        id: mediaAssetId,
        projectId,
        type: "IMAGE",
        url: "/demo/grand-living.jpg",
        mimeType: "image/jpeg",
        title: "Grand Living",
        altText: null,
        sizeBytes: 1200,
        metadata: null,
        createdAt: new Date("2026-06-22T00:00:00.000Z"),
        updatedAt: new Date("2026-06-22T00:00:00.000Z"),
      },
    });

    const response = await postDashboardGalleryItem(
      jsonRequest(`/api/dashboard/galleries/${galleryId}/items`, { mediaAssetId, title: "Grand Living" }),
      { params: Promise.resolve({ id: galleryId }) },
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.item.id).toBe(galleryItemId);
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.GALLERY_WRITE,
    );
    expect(mockedAttachGalleryItem).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      galleryId,
      parsedInput,
      expect.any(String),
    );
  });

  it("rejects media updates when media write permission is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
        requiredPermission: DASHBOARD_PERMISSIONS.MEDIA_WRITE,
      }),
    );

    const response = await patchDashboardMedia(
      jsonRequest(`/api/dashboard/media/${mediaAssetId}`, { title: "Updated" }, csrfToken(), "PATCH"),
      { params: Promise.resolve({ id: mediaAssetId }) },
    );
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.details).toEqual({ requiredPermission: DASHBOARD_PERMISSIONS.MEDIA_WRITE });
    expect(mockedParseMediaInput).not.toHaveBeenCalled();
    expect(mockedUpdateMedia).not.toHaveBeenCalled();
  });

  it("rejects media uploads when media write permission is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
        requiredPermission: DASHBOARD_PERMISSIONS.MEDIA_WRITE,
      }),
    );

    const response = await postDashboardMedia(multipartRequest("/api/dashboard/media", mediaUploadForm()));
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.details).toEqual({ requiredPermission: DASHBOARD_PERMISSIONS.MEDIA_WRITE });
    expect(storageMocks.createStorageAdapter).not.toHaveBeenCalled();
    expect(mockedCreateMedia).not.toHaveBeenCalled();
  });

  it("rejects media uploads before reading multipart body when CSRF is missing", async () => {
    const response = await postDashboardMedia(multipartRequest("/api/dashboard/media", mediaUploadForm(), null));
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.message).toBe("CSRF token is required.");
    expect(storageMocks.createStorageAdapter).not.toHaveBeenCalled();
    expect(mockedCreateMedia).not.toHaveBeenCalled();
  });

  it("rejects media uploads with unsupported content types", async () => {
    const response = await postDashboardMedia(jsonRequest("/api/dashboard/media", { projectId }));

    await expectError(response, 415, "UNSUPPORTED_MEDIA_TYPE");
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.MEDIA_WRITE,
    );
    expect(storageMocks.createStorageAdapter).not.toHaveBeenCalled();
    expect(mockedCreateMedia).not.toHaveBeenCalled();
  });

  it("creates media uploads through protected media write route", async () => {
    mockedCreateMedia.mockResolvedValue({
      id: mediaAssetId,
      projectId,
      type: MediaAssetType.IMAGE,
      provider: MediaStorageProvider.LOCAL,
      storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
      url: "/uploads/local/tenants/tenant_1/projects/project_1/hero.jpg",
      mimeType: "image/jpeg",
      title: "Hero",
      altText: null,
      sizeBytes: 3,
      metadata: { originalFileName: "hero.jpg", optimizationStatus: "pending", source: "dashboard_upload" },
      createdAt: new Date("2026-06-22T00:00:00.000Z"),
      updatedAt: new Date("2026-06-22T00:00:00.000Z"),
    });

    const response = await postDashboardMedia(multipartRequest("/api/dashboard/media", mediaUploadForm()));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.media.id).toBe(mediaAssetId);
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.MEDIA_WRITE,
    );
    expect(storageMocks.putObject).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: authContext.tenantId,
        projectId,
        fileName: "hero.jpg",
        mimeType: "image/jpeg",
        data: expect.any(Uint8Array),
      }),
    );
    expect(mockedCreateMedia).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      expect.objectContaining({
        projectId,
        type: MediaAssetType.IMAGE,
        provider: MediaStorageProvider.LOCAL,
        storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
        title: "Hero",
        metadata: expect.objectContaining({
          originalFileName: "hero.jpg",
          optimizationStatus: "pending",
          source: "dashboard_upload",
          usage: "gallery",
        }),
      }),
      expect.any(String),
    );
  });

  it("rejects invalid media metadata payloads before mutating", async () => {
    mockedParseMediaInput.mockImplementation(() => {
      throw new ApiError("VALIDATION_ERROR", "At least one media field is required.", 400);
    });

    const response = await patchDashboardMedia(
      jsonRequest(`/api/dashboard/media/${mediaAssetId}`, {}, csrfToken(), "PATCH"),
      { params: Promise.resolve({ id: mediaAssetId }) },
    );

    await expectError(response, 400, "VALIDATION_ERROR");
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.MEDIA_WRITE,
    );
    expect(mockedUpdateMedia).not.toHaveBeenCalled();
  });

  it("rejects project creation before parsing or mutating when CSRF is missing", async () => {
    const response = await postDashboardProject(jsonRequest("/api/dashboard/projects", { name: "Sky Villa" }, null));
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.message).toBe("CSRF token is required.");
    expect(mockedParseProjectInput).not.toHaveBeenCalled();
    expect(mockedCreateProject).not.toHaveBeenCalled();
  });

  it("protects lead status updates with lead write RBAC and CSRF", async () => {
    const parsedInput = { status: LeadStatus.QUALIFIED, reason: "Meets budget" };
    mockedParseLeadStatusInput.mockReturnValue(parsedInput);
    mockedUpdateLeadStatus.mockResolvedValue({
      id: leadId,
      projectId: "project_1",
      name: "Lead",
      email: "lead@example.test",
      phone: null,
      status: LeadStatus.QUALIFIED,
      source: "showroom",
      score: null,
      summary: null,
      createdAt: new Date("2026-06-21T00:00:00.000Z"),
      updatedAt: new Date("2026-06-21T00:00:00.000Z"),
    });

    const response = await patchDashboardLeadStatus(
      new Request(`https://example.test/api/dashboard/leads/${leadId}/status`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          [DASHBOARD_CSRF_HEADER_NAME]: csrfToken(),
        },
        body: JSON.stringify({ status: "qualified", reason: "Meets budget" }),
      }),
      { params: Promise.resolve({ id: leadId }) },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.lead.id).toBe(leadId);
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.LEAD_WRITE,
    );
    expect(mockedUpdateLeadStatus).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      leadId,
      parsedInput,
      expect.any(String),
    );
  });

  it("protects scene config updates with scene write RBAC and CSRF", async () => {
    const parsedInput = { config: { scene: { accent: "gold" }, objects: [] } };
    mockedParseSceneInput.mockReturnValue(parsedInput);
    mockedUpdateScene.mockResolvedValue({
      scene: {
        id: "scene_1",
        projectId,
        name: "Blueprint Neon MVP",
        style: "blueprint_neon",
        status: "DRAFT",
        currentVersion: 2,
        updatedAt: new Date("2026-06-21T00:00:00.000Z"),
      },
      objects: [],
      hotspots: [],
      cameraPaths: [],
    });

    const response = await patchDashboardScene(
      jsonRequest(`/api/dashboard/scenes/${projectId}`, { config: parsedInput.config }, csrfToken(), "PATCH"),
      { params: Promise.resolve({ projectId }) },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.scene.currentVersion).toBe(2);
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.SCENE_WRITE,
    );
    expect(mockedUpdateScene).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      projectId,
      parsedInput,
      expect.any(String),
    );
  });

  it("rejects hotspot creation before parsing or mutating when CSRF is missing", async () => {
    const response = await postDashboardHotspot(
      jsonRequest("/api/dashboard/hotspots", { projectId, label: "Sky Suite" }, null),
    );
    const body = await expectError(response, 403, "FORBIDDEN");

    expect(body.error.message).toBe("CSRF token is required.");
    expect(mockedParseHotspotInput).not.toHaveBeenCalled();
    expect(mockedCreateHotspot).not.toHaveBeenCalled();
  });

  it("protects hotspot soft delete with scene write RBAC and CSRF", async () => {
    mockedDeleteHotspot.mockResolvedValue({
      id: hotspotId,
      projectId,
      sceneConfigId: "scene_1",
      roomId: null,
      unitId: null,
      galleryId: null,
      label: "Sky Suite",
      kind: "unit_detail",
      position: { x: 1, y: 2, z: 3 },
      payload: { panel: "unit" },
      sortOrder: 1,
      isActive: false,
      createdAt: new Date("2026-06-21T00:00:00.000Z"),
      updatedAt: new Date("2026-06-21T00:00:00.000Z"),
    });

    const response = await deleteDashboardHotspotRoute(
      new Request(`https://example.test/api/dashboard/hotspots/${hotspotId}`, {
        method: "DELETE",
        headers: {
          [DASHBOARD_CSRF_HEADER_NAME]: csrfToken(),
        },
      }),
      { params: Promise.resolve({ id: hotspotId }) },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.deleted).toBe(true);
    expect(body.data.hotspot.isActive).toBe(false);
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.SCENE_WRITE,
    );
    expect(mockedDeleteHotspot).toHaveBeenCalledWith(
      authContext.tenantId,
      authContext.userId,
      hotspotId,
      expect.any(String),
    );
  });
});
