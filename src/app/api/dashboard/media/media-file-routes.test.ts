import { MediaStorageProvider } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { requireDashboardAccess } from "@/lib/auth/dashboard-auth";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import {
  getDashboardMediaFileReference,
  getPublicProjectMediaFileReference,
} from "@/lib/db/media";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";
import { createStorageAdapter } from "@/lib/storage";
import { GET as getDashboardMediaFile } from "./[id]/file/route";
import { GET as getPublicProjectMediaFile } from "../../public/projects/[slug]/media/[mediaId]/route";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getObject: vi.fn(),
}));

vi.mock("@/lib/auth/dashboard-auth", () => ({
  requireDashboardAccess: vi.fn(),
}));

vi.mock("@/lib/auth/public-access", () => ({
  requirePublicProjectAccess: vi.fn(),
}));

vi.mock("@/lib/db/media", async () => {
  const actual = await vi.importActual<typeof import("@/lib/db/media")>("@/lib/db/media");

  return {
    ...actual,
    getDashboardMediaFileReference: vi.fn(),
    getPublicProjectMediaFileReference: vi.fn(),
  };
});

vi.mock("@/lib/storage", () => ({
  createStorageAdapter: vi.fn(),
}));

const tenantId = "10000000-0000-4000-8000-000000000001";
const projectId = "10000000-0000-4000-8000-000000000101";
const mediaAssetId = "10000000-0000-4000-8000-000000001101";

const authContext = {
  tenantId,
  tenantSlug: "gpa-the-luxury-demo",
  tenantName: "GPA The Luxury",
  userId: "10000000-0000-4000-8000-000000000201",
  userEmail: "admin@example.test",
  userName: "Admin",
  tenantUserId: "10000000-0000-4000-8000-000000000211",
  roleId: "10000000-0000-4000-8000-000000000221",
  roleSlug: "owner",
  roleName: "Owner",
  permissionKeys: [DASHBOARD_PERMISSIONS.PROJECT_READ],
  authSource: "signed_session" as const,
  sessionId: "session_1",
  sessionIssuedAt: 1,
  sessionExpiresAt: 2,
};

const mediaReference = {
  id: mediaAssetId,
  tenantId,
  projectId,
  provider: MediaStorageProvider.LOCAL,
  storageKey: "tenants/demo/projects/project/hero.jpg",
  mimeType: "image/jpeg",
  sizeBytes: 3,
  variantName: null,
};

const mockedRequireDashboardAccess = vi.mocked(requireDashboardAccess);
const mockedRequirePublicProjectAccess = vi.mocked(requirePublicProjectAccess);
const mockedGetDashboardMediaFileReference = vi.mocked(getDashboardMediaFileReference);
const mockedGetPublicProjectMediaFileReference = vi.mocked(getPublicProjectMediaFileReference);
const mockedCreateStorageAdapter = vi.mocked(createStorageAdapter);

async function expectJsonError(response: Response, status: number, code: string) {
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
}

describe("secure media file routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedRequireDashboardAccess.mockResolvedValue(authContext);
    mockedRequirePublicProjectAccess.mockResolvedValue({
      tenantId,
      tenantSlug: "gpa-the-luxury-demo",
      project: {
        id: projectId,
        name: "Sky Villa",
        slug: "sky-villa",
        status: "PUBLISHED",
        shortDescription: null,
        longDescription: null,
        locationName: null,
        city: "Jakarta",
        country: "Indonesia",
        currency: "IDR",
        brandName: null,
        publishedAt: new Date("2026-06-22T00:00:00.000Z"),
        createdAt: new Date("2026-06-22T00:00:00.000Z"),
        updatedAt: new Date("2026-06-22T00:00:00.000Z"),
      },
    });
    mockedGetDashboardMediaFileReference.mockResolvedValue(mediaReference);
    mockedGetPublicProjectMediaFileReference.mockResolvedValue(mediaReference);
    mocks.getObject.mockResolvedValue(new Uint8Array([1, 2, 3]));
    mockedCreateStorageAdapter.mockReturnValue({
      getObject: mocks.getObject,
      putObject: vi.fn(),
      deleteObject: vi.fn(),
    });
  });

  it("streams dashboard media bytes after dashboard project read access", async () => {
    const response = await getDashboardMediaFile(
      new Request(`https://example.test/api/dashboard/media/${mediaAssetId}/file`),
      { params: Promise.resolve({ id: mediaAssetId }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/jpeg");
    expect(response.headers.get("cache-control")).toBe("private, max-age=60");
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.PROJECT_READ,
    );
    expect(mockedGetDashboardMediaFileReference).toHaveBeenCalledWith(tenantId, mediaAssetId, null);
    expect(mocks.getObject).toHaveBeenCalledWith(mediaReference.storageKey);
  });

  it("streams dashboard media variants by safe variant name", async () => {
    mockedGetDashboardMediaFileReference.mockResolvedValue({
      ...mediaReference,
      id: "variant_1",
      storageKey: "tenants/demo/projects/project/variants/thumbnail/hero-thumbnail.jpg",
      variantName: "thumbnail",
    });

    const response = await getDashboardMediaFile(
      new Request(`https://example.test/api/dashboard/media/${mediaAssetId}/file?variant=thumbnail`),
      { params: Promise.resolve({ id: mediaAssetId }) },
    );

    expect(response.status).toBe(200);
    expect(mockedGetDashboardMediaFileReference).toHaveBeenCalledWith(tenantId, mediaAssetId, "thumbnail");
  });

  it("returns envelope errors for invalid dashboard variant names", async () => {
    const response = await getDashboardMediaFile(
      new Request(`https://example.test/api/dashboard/media/${mediaAssetId}/file?variant=../secret`),
      { params: Promise.resolve({ id: mediaAssetId }) },
    );

    await expectJsonError(response, 400, "VALIDATION_ERROR");
    expect(mockedRequireDashboardAccess).not.toHaveBeenCalled();
    expect(mocks.getObject).not.toHaveBeenCalled();
  });

  it("returns envelope errors when dashboard media is outside tenant scope", async () => {
    mockedGetDashboardMediaFileReference.mockResolvedValue(null);

    const response = await getDashboardMediaFile(
      new Request(`https://example.test/api/dashboard/media/${mediaAssetId}/file`),
      { params: Promise.resolve({ id: mediaAssetId }) },
    );

    await expectJsonError(response, 404, "MEDIA_NOT_FOUND");
    expect(mocks.getObject).not.toHaveBeenCalled();
  });

  it("streams public media only after published project access resolves", async () => {
    const response = await getPublicProjectMediaFile(
      new Request(`https://example.test/api/public/projects/sky-villa/media/${mediaAssetId}?variant=thumbnail`),
      { params: Promise.resolve({ slug: "sky-villa", mediaId: mediaAssetId }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, max-age=300, s-maxage=300");
    expect(mockedRequirePublicProjectAccess).toHaveBeenCalledWith("sky-villa");
    expect(mockedGetPublicProjectMediaFileReference).toHaveBeenCalledWith(
      tenantId,
      projectId,
      mediaAssetId,
      "thumbnail",
    );
  });

  it("rejects public media when published project access fails", async () => {
    mockedRequirePublicProjectAccess.mockRejectedValueOnce(
      new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404),
    );

    const response = await getPublicProjectMediaFile(
      new Request(`https://example.test/api/public/projects/draft/media/${mediaAssetId}`),
      { params: Promise.resolve({ slug: "draft", mediaId: mediaAssetId }) },
    );

    await expectJsonError(response, 404, "PROJECT_NOT_FOUND");
    expect(mockedGetPublicProjectMediaFileReference).not.toHaveBeenCalled();
    expect(mocks.getObject).not.toHaveBeenCalled();
  });
});
