import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { MediaAssetType, MediaStorageProvider } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  DASHBOARD_UPLOAD_MAX_BYTES,
  inferDashboardMediaAssetType,
  validateDashboardUploadFile,
} from "@/lib/security/uploads";
import { getStorageConfig } from "@/lib/storage/config";
import { LocalStorageAdapter } from "@/lib/storage/local";
import { S3CompatibleStorageAdapter } from "@/lib/storage/s3";

describe("storage abstraction", () => {
  it("defaults to local storage without requiring provider credentials", () => {
    const config = getStorageConfig({});

    expect(config.driver).toBe("local");
    expect(config.local.rootDir).toBe(".local/uploads");
    expect(config.s3.enabled).toBe(false);
  });

  it("stores local uploads inside the configured root and returns a local provider reference", async () => {
    const rootDir = await mkdtemp(path.join(tmpdir(), "gpa-upload-"));

    try {
      const storage = new LocalStorageAdapter({
        rootDir,
        publicBaseUrl: "/uploads/local",
      });
      const stored = await storage.putObject({
        tenantId: "tenant_1",
        projectId: "project_1",
        fileName: "../Hero Image.jpg",
        mimeType: "image/jpeg",
        data: new TextEncoder().encode("image-bytes"),
      });
      const storedPath = path.join(rootDir, ...stored.storageKey.split("/"));

      expect(stored.provider).toBe(MediaStorageProvider.LOCAL);
      expect(stored.storageKey).toContain("tenants/tenant_1/projects/project_1/");
      expect(stored.storageKey).not.toContain("..");
      expect(stored.url).toContain("/uploads/local/tenants/tenant_1/projects/project_1/");
      expect(await readFile(storedPath, "utf8")).toBe("image-bytes");
    } finally {
      await rm(rootDir, { recursive: true, force: true });
    }
  });

  it("keeps the S3-compatible adapter as a disabled MVP seam", async () => {
    const storage = new S3CompatibleStorageAdapter({
      enabled: false,
      endpoint: null,
      bucket: null,
      region: null,
      publicBaseUrl: null,
    });

    await expect(
      storage.putObject({
        tenantId: "tenant_1",
        projectId: null,
        fileName: "hero.jpg",
        mimeType: "image/jpeg",
        data: new Uint8Array([1]),
      }),
    ).rejects.toMatchObject({
      code: "INTERNAL_ERROR",
      message: "S3-compatible uploads are disabled for the MVP storage seam.",
    });
  });
});

describe("dashboard upload validation", () => {
  it("infers media asset types from allowed MIME types and filenames", () => {
    expect(inferDashboardMediaAssetType("image/jpeg", "hero.jpg")).toBe(MediaAssetType.IMAGE);
    expect(inferDashboardMediaAssetType("application/pdf", "sky-floorplan.pdf")).toBe(MediaAssetType.FLOORPLAN);
    expect(inferDashboardMediaAssetType("video/mp4", "walkthrough.mp4")).toBe(MediaAssetType.VIDEO);
  });

  it("rejects unsupported or oversized uploads before storage writes", () => {
    expect(() =>
      validateDashboardUploadFile({
        fileName: "hero.bmp",
        mimeType: "image/bmp",
        sizeBytes: 10,
      }),
    ).toThrow(ApiError);

    expect(() =>
      validateDashboardUploadFile({
        fileName: "hero.jpg",
        mimeType: "image/jpeg",
        sizeBytes: DASHBOARD_UPLOAD_MAX_BYTES + 1,
      }),
    ).toThrow(ApiError);
  });
});
