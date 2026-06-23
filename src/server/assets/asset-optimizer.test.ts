import { AuditAction, MediaAssetType, MediaStorageProvider } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { PrismaClientLike } from "@/lib/db/prisma";
import type { StorageAdapter } from "@/lib/storage";
import { ASSET_OPTIMIZATION_VARIANTS } from "@/server/jobs/asset-optimization-jobs";
import { processMediaAssetOptimization } from "@/server/assets/asset-optimizer";

const tenantId = "tenant_1";
const projectId = "10000000-0000-4000-8000-000000000101";
const mediaAssetId = "10000000-0000-4000-8000-000000001101";
const storageKey = "tenants/tenant_1/projects/project_1/hero.jpg";

function imageMedia(overrides: Record<string, unknown> = {}) {
  return {
    id: mediaAssetId,
    tenantId,
    projectId,
    type: MediaAssetType.IMAGE,
    provider: MediaStorageProvider.LOCAL,
    storageKey,
    url: "/uploads/local/tenants/tenant_1/projects/project_1/hero.jpg",
    mimeType: "image/jpeg",
    variants: [],
    ...overrides,
  };
}

function storageMock(overrides: Partial<StorageAdapter> = {}) {
  return {
    getObject: vi.fn(async () => new Uint8Array([1, 2, 3])),
    putObject: vi.fn(async (input) => ({
      provider: MediaStorageProvider.LOCAL,
      storageKey: input.storageKey ?? "variant.jpg",
      url: `/uploads/local/${input.storageKey ?? "variant.jpg"}`,
      mimeType: input.mimeType,
      sizeBytes: input.data.byteLength,
    })),
    deleteObject: vi.fn(async () => undefined),
    ...overrides,
  } satisfies StorageAdapter;
}

describe("asset optimization worker foundation", () => {
  it("creates tenant-scoped image variants and audit rows", async () => {
    const operations: string[] = [];
    const storage = storageMock();
    const tx = {
      mediaAsset: {
        findFirst: async () => {
          operations.push("tx.mediaAsset.findFirst");
          return { id: mediaAssetId, tenantId, projectId };
        },
      },
      mediaAssetVariant: {
        findMany: async () => {
          operations.push("mediaAssetVariant.findMany");
          return [];
        },
        create: async (args: { data: Record<string, unknown> }) => {
          operations.push(`mediaAssetVariant.create:${args.data.name as string}`);
          expect(args.data).toEqual(
            expect.objectContaining({
              tenantId,
              mediaAssetId,
              storageKey: expect.stringContaining(`variants/${args.data.name as string}/`),
            }),
          );

          return {
            id: `${args.data.name as string}_id`,
            name: args.data.name,
            storageKey: args.data.storageKey,
            url: args.data.url,
            mimeType: args.data.mimeType,
            width: args.data.width,
            height: args.data.height,
          };
        },
      },
      auditLog: {
        create: async (args: { data: Record<string, unknown> }) => {
          operations.push("auditLog.create");
          expect(args.data).toEqual(
            expect.objectContaining({
              tenantId,
              projectId,
              actorUserId: null,
              action: AuditAction.CREATE,
              entityType: "MediaAssetVariant",
              metadata: expect.objectContaining({
                source: "asset_optimization_worker",
                mediaAssetId,
                mode: "local_copy_placeholder",
              }),
            }),
          );
        },
      },
    };
    const client = {
      mediaAsset: {
        findFirst: async () => {
          operations.push("mediaAsset.findFirst");
          return imageMedia();
        },
      },
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const result = await processMediaAssetOptimization(tenantId, mediaAssetId, client, storage);

    expect(result.status).toBe("success");
    expect(result.createdVariants.map((variant) => variant.name)).toEqual(
      ASSET_OPTIMIZATION_VARIANTS.map((variant) => variant.name),
    );
    expect(storage.getObject).toHaveBeenCalledWith(storageKey);
    expect(storage.putObject).toHaveBeenCalledTimes(ASSET_OPTIMIZATION_VARIANTS.length);
    expect(operations).toEqual([
      "mediaAsset.findFirst",
      "tx.mediaAsset.findFirst",
      "mediaAssetVariant.findMany",
      "mediaAssetVariant.create:webp_1920",
      "auditLog.create",
      "mediaAssetVariant.create:webp_1024",
      "auditLog.create",
      "mediaAssetVariant.create:thumbnail",
      "auditLog.create",
    ]);
  });

  it("is idempotent when all target variants already exist", async () => {
    const storage = storageMock();
    const client = {
      mediaAsset: {
        findFirst: async () =>
          imageMedia({
            variants: ASSET_OPTIMIZATION_VARIANTS.map((variant) => ({
              id: `${variant.name}_id`,
              name: variant.name,
              storageKey: `${variant.name}.jpg`,
              url: `/uploads/local/${variant.name}.jpg`,
              mimeType: "image/jpeg",
              width: variant.width,
              height: variant.height,
            })),
          }),
      },
    } as unknown as PrismaClientLike;

    const result = await processMediaAssetOptimization(tenantId, mediaAssetId, client, storage);

    expect(result).toEqual(
      expect.objectContaining({
        status: "skipped",
        reason: "already_optimized",
        createdVariants: [],
      }),
    );
    expect(storage.getObject).not.toHaveBeenCalled();
    expect(storage.putObject).not.toHaveBeenCalled();
  });

  it("skips invalid or unsupported media assets safely", async () => {
    const storage = storageMock();
    const client = {
      mediaAsset: {
        findFirst: async () =>
          imageMedia({
            type: MediaAssetType.DOCUMENT,
            mimeType: "application/pdf",
          }),
      },
    } as unknown as PrismaClientLike;

    const result = await processMediaAssetOptimization(tenantId, mediaAssetId, client, storage);

    expect(result).toEqual(
      expect.objectContaining({
        status: "skipped",
        reason: "unsupported_media_asset",
        createdVariants: [],
      }),
    );
    expect(storage.getObject).not.toHaveBeenCalled();
    expect(storage.putObject).not.toHaveBeenCalled();
  });

  it("does not process image MIME types outside the upload allowlist", async () => {
    const storage = storageMock();
    const client = {
      mediaAsset: {
        findFirst: async () =>
          imageMedia({
            mimeType: "image/gif",
          }),
      },
    } as unknown as PrismaClientLike;

    const result = await processMediaAssetOptimization(tenantId, mediaAssetId, client, storage);

    expect(result).toEqual(
      expect.objectContaining({
        status: "skipped",
        reason: "unsupported_media_asset",
      }),
    );
    expect(storage.getObject).not.toHaveBeenCalled();
  });

  it("records failure without mutating the original media asset", async () => {
    const operations: string[] = [];
    const storage = storageMock({
      getObject: vi.fn(async () => {
        throw new Error("missing local file");
      }),
    });
    const client = {
      mediaAsset: {
        findFirst: async () => {
          operations.push("mediaAsset.findFirst");
          return imageMedia();
        },
        update: async () => {
          operations.push("mediaAsset.update");
        },
      },
      auditLog: {
        create: async (args: { data: Record<string, unknown> }) => {
          operations.push("auditLog.create");
          expect(args.data).toEqual(
            expect.objectContaining({
              tenantId,
              projectId,
              actorUserId: null,
              action: AuditAction.UPDATE,
              entityType: "MediaAsset",
              entityId: mediaAssetId,
              metadata: expect.objectContaining({
                source: "asset_optimization_worker",
                status: "failed",
                errorCode: "ASSET_OPTIMIZATION_FAILED",
                errorMessage: "missing local file",
              }),
            }),
          );
        },
      },
    } as unknown as PrismaClientLike;

    const result = await processMediaAssetOptimization(tenantId, mediaAssetId, client, storage);

    expect(result).toEqual(
      expect.objectContaining({
        status: "failed",
        errorCode: "ASSET_OPTIMIZATION_FAILED",
        errorMessage: "missing local file",
        createdVariants: [],
      }),
    );
    expect(storage.putObject).not.toHaveBeenCalled();
    expect(operations).toEqual(["mediaAsset.findFirst", "auditLog.create"]);
  });
});
