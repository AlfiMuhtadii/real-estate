import { AuditAction, MediaAssetType, MediaStorageProvider } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  attachDashboardGalleryItem,
  createDashboardGallery,
  deleteDashboardGallery,
  parseDashboardGalleryCreateInput,
  parseDashboardGalleryItemCreateInput,
  parseDashboardGalleryReorderInput,
} from "@/lib/db/galleries";
import {
  createDashboardMediaAsset,
  getDashboardMediaFileReference,
  getPublicProjectMediaFileReference,
  parseDashboardMediaAssetUpdateInput,
  updateDashboardMediaAsset,
} from "@/lib/db/media";
import type { PrismaClientLike } from "@/lib/db/prisma";

const tenantId = "tenant_1";
const userId = "user_1";
const projectId = "10000000-0000-4000-8000-000000000101";
const galleryId = "10000000-0000-4000-8000-000000001201";
const itemId = "10000000-0000-4000-8000-000000001301";
const mediaAssetId = "10000000-0000-4000-8000-000000001101";
const now = new Date("2026-06-22T00:00:00.000Z");

function galleryRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: galleryId,
    projectId,
    slug: "showroom-gallery",
    title: "Showroom Gallery",
    description: "Seed gallery",
    createdAt: now,
    updatedAt: now,
    items: [],
    ...overrides,
  };
}

function mediaRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: mediaAssetId,
    projectId,
    type: MediaAssetType.IMAGE,
    provider: "LOCAL",
    storageKey: "demo/grand-living.jpg",
    url: "/demo/grand-living.jpg",
    mimeType: "image/jpeg",
    title: "Grand Living",
    altText: "Grand living room",
    sizeBytes: 1200,
    metadata: { width: 800, height: 520, visibility: "public" },
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function itemRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: itemId,
    galleryId,
    mediaAssetId,
    title: "Grand Living",
    caption: null,
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
    mediaAsset: mediaRecord(),
    ...overrides,
  };
}

describe("gallery and media dashboard mutation services", () => {
  it("creates a tenant-scoped gallery and audit log in one transaction", async () => {
    const operations: string[] = [];
    const tx = {
      project: {
        findFirst: async (args: unknown) => {
          operations.push("project.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: projectId, tenantId } }));
          return { id: projectId };
        },
      },
      gallery: {
        create: async (args: unknown) => {
          operations.push("gallery.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                title: "Private Gallery",
                slug: "private-gallery",
              }),
            }),
          );
          return galleryRecord({ title: "Private Gallery", slug: "private-gallery" });
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                actorUserId: userId,
                action: AuditAction.CREATE,
                entityType: "Gallery",
                entityId: galleryId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const gallery = await createDashboardGallery(
      tenantId,
      userId,
      parseDashboardGalleryCreateInput({
        projectId,
        title: "Private Gallery",
        slug: "private-gallery",
      }),
      "req_1",
      client,
    );

    expect(gallery.id).toBe(galleryId);
    expect(operations).toEqual(["project.findFirst", "gallery.create", "auditLog.create"]);
  });

  it("rejects cross-project or cross-tenant media attachment to a gallery", async () => {
    const tx = {
      gallery: {
        findFirst: async () => galleryRecord(),
      },
      mediaAsset: {
        findFirst: async (args: unknown) => {
          expect(args).toEqual(
            expect.objectContaining({
              where: expect.objectContaining({
                id: mediaAssetId,
                tenantId,
                OR: [{ projectId }, { projectId: null }],
              }),
            }),
          );
          return null;
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    await expect(
      attachDashboardGalleryItem(
        tenantId,
        userId,
        galleryId,
        parseDashboardGalleryItemCreateInput({ mediaAssetId, title: "Grand Living" }),
        "req_1",
        client,
      ),
    ).rejects.toMatchObject({ code: "MEDIA_NOT_FOUND" });
  });

  it("attaches a gallery item and writes an audit log", async () => {
    const operations: string[] = [];
    const tx = {
      gallery: {
        findFirst: async () => {
          operations.push("gallery.findFirst");
          return galleryRecord();
        },
      },
      mediaAsset: {
        findFirst: async () => {
          operations.push("mediaAsset.findFirst");
          return { id: mediaAssetId };
        },
      },
      galleryItem: {
        create: async (args: unknown) => {
          operations.push("galleryItem.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                galleryId,
                mediaAssetId,
              }),
            }),
          );
          return itemRecord();
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                actorUserId: userId,
                action: AuditAction.CREATE,
                entityType: "GalleryItem",
                entityId: itemId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const item = await attachDashboardGalleryItem(
      tenantId,
      userId,
      galleryId,
      parseDashboardGalleryItemCreateInput({ mediaAssetId, title: "Grand Living" }),
      "req_1",
      client,
    );

    expect(item.id).toBe(itemId);
    expect(operations).toEqual(["gallery.findFirst", "mediaAsset.findFirst", "galleryItem.create", "auditLog.create"]);
  });

  it("blocks gallery deletion while scene hotspots still reference it", async () => {
    const tx = {
      gallery: {
        findFirst: async () => galleryRecord(),
      },
      sceneHotspot: {
        count: async (args: unknown) => {
          expect(args).toEqual(expect.objectContaining({ where: { tenantId, galleryId } }));
          return 1;
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    await expect(deleteDashboardGallery(tenantId, userId, galleryId, "req_1", client)).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("updates media metadata inside tenant scope and writes an audit log", async () => {
    const operations: string[] = [];
    const before = mediaRecord();
    const after = mediaRecord({ title: "Updated", altText: "Updated alt" });
    const tx = {
      mediaAsset: {
        findFirst: async (args: unknown) => {
          operations.push("mediaAsset.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: mediaAssetId, tenantId } }));
          return before;
        },
        update: async (args: unknown) => {
          operations.push("mediaAsset.update");
          expect(args).toEqual(
            expect.objectContaining({
              where: { id: mediaAssetId },
              data: expect.objectContaining({
                title: "Updated",
                altText: "Updated alt",
              }),
            }),
          );
          return after;
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                actorUserId: userId,
                action: AuditAction.UPDATE,
                entityType: "MediaAsset",
                entityId: mediaAssetId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const media = await updateDashboardMediaAsset(
      tenantId,
      userId,
      mediaAssetId,
      parseDashboardMediaAssetUpdateInput({ title: "Updated", altText: "Updated alt" }),
      "req_1",
      client,
    );

    expect(media.title).toBe("Updated");
    expect(operations).toEqual(["mediaAsset.findFirst", "mediaAsset.update", "auditLog.create"]);
  });

  it("resolves media file references only inside tenant and project scope", async () => {
    const client = {
      mediaAsset: {
        findFirst: async (args: unknown) => {
          expect(args).toEqual(
            expect.objectContaining({
              where: {
                id: mediaAssetId,
                tenantId,
                OR: [{ projectId }, { projectId: null }],
              },
            }),
          );
          return {
            id: mediaAssetId,
            tenantId,
            projectId,
            provider: MediaStorageProvider.LOCAL,
            storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
            mimeType: "image/jpeg",
            sizeBytes: 3,
            metadata: { visibility: "public" },
          };
        },
      },
    } as unknown as PrismaClientLike;

    const media = await getPublicProjectMediaFileReference(tenantId, projectId, mediaAssetId, null, client);

    expect(media).toEqual(
      expect.objectContaining({
        id: mediaAssetId,
        tenantId,
        projectId,
        provider: MediaStorageProvider.LOCAL,
        storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
        variantName: null,
      }),
    );
  });

  it("does not resolve private media through public project media references", async () => {
    const client = {
      mediaAsset: {
        findFirst: async () => ({
          id: mediaAssetId,
          tenantId,
          projectId,
          provider: MediaStorageProvider.LOCAL,
          storageKey: "tenants/tenant_1/projects/project_1/private.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 3,
          metadata: { visibility: "private" },
        }),
      },
    } as unknown as PrismaClientLike;

    const media = await getPublicProjectMediaFileReference(tenantId, projectId, mediaAssetId, null, client);

    expect(media).toBeNull();
  });

  it("resolves dashboard media variants through tenant-scoped parent media", async () => {
    const client = {
      mediaAssetVariant: {
        findFirst: async (args: unknown) => {
          expect(args).toEqual(
            expect.objectContaining({
              where: {
                tenantId,
                mediaAssetId,
                name: "thumbnail",
                mediaAsset: {
                  tenantId,
                },
              },
            }),
          );
          return {
            id: "variant_1",
            tenantId,
            mediaAssetId,
            name: "thumbnail",
            storageKey: "tenants/tenant_1/projects/project_1/variants/thumbnail/hero-thumbnail.jpg",
            mimeType: "image/jpeg",
            mediaAsset: {
              id: mediaAssetId,
              tenantId,
              projectId,
              provider: MediaStorageProvider.LOCAL,
              sizeBytes: 3,
              metadata: { visibility: "private" },
            },
          };
        },
      },
    } as unknown as PrismaClientLike;

    const media = await getDashboardMediaFileReference(tenantId, mediaAssetId, "thumbnail", client);

    expect(media).toEqual(
      expect.objectContaining({
        id: "variant_1",
        tenantId,
        projectId,
        storageKey: "tenants/tenant_1/projects/project_1/variants/thumbnail/hero-thumbnail.jpg",
        variantName: "thumbnail",
      }),
    );
  });

  it("creates uploaded media inside tenant/project scope and writes an audit log", async () => {
    const operations: string[] = [];
    const tx = {
      project: {
        findFirst: async (args: unknown) => {
          operations.push("project.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: projectId, tenantId } }));
          return { id: projectId };
        },
      },
      mediaAsset: {
        create: async (args: unknown) => {
          operations.push("mediaAsset.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                type: MediaAssetType.IMAGE,
                provider: MediaStorageProvider.LOCAL,
                storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
                metadata: expect.objectContaining({ visibility: "private" }),
              }),
            }),
          );
          return mediaRecord({ storageKey: "tenants/tenant_1/projects/project_1/hero.jpg" });
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                actorUserId: userId,
                action: AuditAction.CREATE,
                entityType: "MediaAsset",
                entityId: mediaAssetId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const media = await createDashboardMediaAsset(
      tenantId,
      userId,
      {
        projectId,
        type: MediaAssetType.IMAGE,
        provider: MediaStorageProvider.LOCAL,
        storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
        url: "/uploads/local/tenants/tenant_1/projects/project_1/hero.jpg",
        mimeType: "image/jpeg",
        title: "Hero",
        altText: null,
        sizeBytes: 3,
        metadata: { originalFileName: "hero.jpg", optimizationStatus: "pending" },
      },
      "req_1",
      client,
    );

    expect(media.id).toBe(mediaAssetId);
    expect(operations).toEqual(["project.findFirst", "mediaAsset.create", "auditLog.create"]);
  });

  it("rejects uploaded media when project is outside tenant scope", async () => {
    const operations: string[] = [];
    const tx = {
      project: {
        findFirst: async (args: unknown) => {
          operations.push("project.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: projectId, tenantId } }));
          return null;
        },
      },
      mediaAsset: {
        create: async () => {
          operations.push("mediaAsset.create");
          return mediaRecord();
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    await expect(
      createDashboardMediaAsset(
        tenantId,
        userId,
        {
          projectId,
          type: MediaAssetType.IMAGE,
          provider: MediaStorageProvider.LOCAL,
          storageKey: "tenants/tenant_1/projects/project_1/hero.jpg",
          url: "/uploads/local/tenants/tenant_1/projects/project_1/hero.jpg",
          mimeType: "image/jpeg",
          title: "Hero",
          altText: null,
          sizeBytes: 3,
          metadata: null,
        },
        "req_1",
        client,
      ),
    ).rejects.toMatchObject({ code: "PROJECT_NOT_FOUND" });
    expect(operations).toEqual(["project.findFirst"]);
  });

  it("rejects invalid gallery/media payloads", () => {
    expect(() => parseDashboardGalleryCreateInput({ title: "Missing project and slug" })).toThrow(ApiError);
    expect(() => parseDashboardGalleryReorderInput({ itemIds: [itemId, itemId] })).toThrow(ApiError);
    expect(() => parseDashboardMediaAssetUpdateInput({ sizeBytes: -1 })).toThrow(ApiError);
    expect(() => parseDashboardMediaAssetUpdateInput({ metadata: { visibility: "internal" } })).toThrow(ApiError);
  });
});
