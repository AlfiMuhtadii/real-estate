import path from "node:path";
import { AuditAction, MediaAssetType, MediaStorageProvider, Prisma } from "@prisma/client";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import { DASHBOARD_UPLOAD_ALLOWED_MIME_TYPES } from "@/lib/security/uploads";
import { createStorageAdapter, type StorageAdapter, type StoredObject } from "@/lib/storage";
import {
  ASSET_OPTIMIZATION_VARIANTS,
  assetOptimizationJobEnvelope,
  type AssetOptimizationVariantName,
} from "@/server/jobs/asset-optimization-jobs";
import { WorkerProcessingError } from "@/server/jobs/types";

const optimizableTypes = new Set<MediaAssetType>([
  MediaAssetType.IMAGE,
  MediaAssetType.FLOORPLAN,
  MediaAssetType.SITEPLAN,
  MediaAssetType.LOGO,
]);
const allowedUploadMimeTypes = new Set<string>(DASHBOARD_UPLOAD_ALLOWED_MIME_TYPES);

const mediaForOptimizationSelect = {
  id: true,
  tenantId: true,
  projectId: true,
  type: true,
  provider: true,
  storageKey: true,
  url: true,
  mimeType: true,
  variants: {
    select: {
      id: true,
      name: true,
      storageKey: true,
      url: true,
      mimeType: true,
      width: true,
      height: true,
    },
  },
} satisfies Prisma.MediaAssetSelect;

type MediaForOptimization = Prisma.MediaAssetGetPayload<{ select: typeof mediaForOptimizationSelect }>;
type AssetOptimizationStatus = "success" | "skipped" | "failed";
type AssetOptimizationVariantTarget = (typeof ASSET_OPTIMIZATION_VARIANTS)[number];
type StoredVariantCandidate = {
  target: AssetOptimizationVariantTarget;
  stored: StoredObject;
};

export type AssetOptimizationVariantResult = {
  name: AssetOptimizationVariantName;
  storageKey: string;
  url: string;
  mimeType: string | null;
  width: number | null;
  height: number | null;
};

export type AssetOptimizationResult = {
  mediaAssetId: string;
  tenantId: string;
  projectId: string | null;
  status: AssetOptimizationStatus;
  reason?: string;
  createdVariants: AssetOptimizationVariantResult[];
  existingVariants: string[];
  errorCode?: string;
  errorMessage?: string;
};

export type AssetOptimizationRunSummary = {
  scanned: number;
  succeeded: number;
  skipped: number;
  failed: number;
  results: AssetOptimizationResult[];
};

function isImageMimeType(mimeType: string | null) {
  const normalizedMimeType = mimeType?.toLowerCase() ?? "";

  return normalizedMimeType.startsWith("image/") && allowedUploadMimeTypes.has(normalizedMimeType);
}

function isOptimizableMedia(media: MediaForOptimization) {
  return media.provider === MediaStorageProvider.LOCAL && optimizableTypes.has(media.type) && isImageMimeType(media.mimeType);
}

function sanitizeVariantSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");
}

function createVariantStorageKey(originalStorageKey: string, variantName: string) {
  const parsed = path.posix.parse(originalStorageKey);
  const extension = parsed.ext || ".bin";
  const fileName = `${parsed.name}-${sanitizeVariantSegment(variantName)}${extension}`;

  return path.posix.join(parsed.dir, "variants", sanitizeVariantSegment(variantName), fileName);
}

function normalizeWorkerError(error: unknown) {
  if (error instanceof WorkerProcessingError) {
    return error;
  }

  if (error instanceof Error) {
    return new WorkerProcessingError("ASSET_OPTIMIZATION_FAILED", error.message, false);
  }

  return new WorkerProcessingError("ASSET_OPTIMIZATION_FAILED", "Asset optimization failed.", false);
}

async function recordAssetOptimizationFailure(
  client: PrismaClientLike,
  tenantId: string,
  mediaAssetId: string,
  projectId: string | null,
  error: WorkerProcessingError,
) {
  await client.auditLog.create({
    data: {
      tenantId,
      projectId,
      actorUserId: null,
      action: AuditAction.UPDATE,
      entityType: "MediaAsset",
      entityId: mediaAssetId,
      metadata: {
        source: "asset_optimization_worker",
        status: "failed",
        errorCode: error.code,
        errorMessage: error.message,
      },
    },
    select: { id: true },
  });
}

async function getMediaForOptimization(tenantId: string, mediaAssetId: string, client: PrismaClientLike) {
  const media = await client.mediaAsset.findFirst({
    where: { id: mediaAssetId, tenantId },
    select: mediaForOptimizationSelect,
  });

  if (!media) {
    throw new WorkerProcessingError("MEDIA_NOT_FOUND", "Media asset was not found for optimization.", false);
  }

  return media;
}

function toExistingVariantNames(media: MediaForOptimization) {
  return media.variants.map((variant) => variant.name);
}

function missingVariantTargets(media: MediaForOptimization) {
  const existingVariantNames = new Set(toExistingVariantNames(media));

  return ASSET_OPTIMIZATION_VARIANTS.filter((variant) => !existingVariantNames.has(variant.name));
}

export async function processMediaAssetOptimization(
  tenantId: string,
  mediaAssetId: string,
  client: PrismaClientLike = prisma,
  storage: StorageAdapter = createStorageAdapter(),
): Promise<AssetOptimizationResult> {
  let media: MediaForOptimization | null = null;

  try {
    media = await getMediaForOptimization(tenantId, mediaAssetId, client);

    if (!isOptimizableMedia(media)) {
      return {
        mediaAssetId: media.id,
        tenantId: media.tenantId,
        projectId: media.projectId,
        status: "skipped",
        reason: "unsupported_media_asset",
        createdVariants: [],
        existingVariants: toExistingVariantNames(media),
      };
    }

    const currentMedia = media;
    const targets = missingVariantTargets(currentMedia);

    if (targets.length === 0) {
      return {
        mediaAssetId: currentMedia.id,
        tenantId: currentMedia.tenantId,
        projectId: currentMedia.projectId,
        status: "skipped",
        reason: "already_optimized",
        createdVariants: [],
        existingVariants: toExistingVariantNames(currentMedia),
      };
    }

    const sourceBytes = await storage.getObject(currentMedia.storageKey);
    const storedVariants: StoredVariantCandidate[] = [];

    for (const target of targets) {
      const storageKey = createVariantStorageKey(currentMedia.storageKey, target.name);
      const stored = await storage.putObject({
        tenantId: currentMedia.tenantId,
        projectId: currentMedia.projectId,
        fileName: path.posix.basename(storageKey),
        mimeType: currentMedia.mimeType ?? "application/octet-stream",
        data: sourceBytes,
        storageKey,
      });

      storedVariants.push({
        target,
        stored,
      });
    }

    try {
      const createdVariants = await client.$transaction(async (tx) => {
        const scopedMedia = await tx.mediaAsset.findFirst({
          where: { id: currentMedia.id, tenantId: currentMedia.tenantId },
          select: { id: true, tenantId: true, projectId: true },
        });

        if (!scopedMedia) {
          throw new WorkerProcessingError("MEDIA_NOT_FOUND", "Media asset scope disappeared during optimization.", false);
        }

        const existingVariants = await tx.mediaAssetVariant.findMany({
          where: {
            tenantId: currentMedia.tenantId,
            mediaAssetId: currentMedia.id,
            name: { in: storedVariants.map((variant) => variant.target.name) },
          },
          select: { name: true },
        });
        const existingVariantNames = new Set(existingVariants.map((variant) => variant.name));
        const created = [];

        for (const item of storedVariants) {
          if (existingVariantNames.has(item.target.name)) {
            continue;
          }

          const variant = await tx.mediaAssetVariant.create({
            data: {
              tenantId: currentMedia.tenantId,
              mediaAssetId: currentMedia.id,
              name: item.target.name,
              width: item.target.width,
              height: item.target.height,
              storageKey: item.stored.storageKey,
              url: item.stored.url,
              mimeType: item.stored.mimeType,
            },
            select: {
              id: true,
              name: true,
              storageKey: true,
              url: true,
              mimeType: true,
              width: true,
              height: true,
            },
          });

          await tx.auditLog.create({
            data: {
              tenantId: currentMedia.tenantId,
              projectId: currentMedia.projectId,
              actorUserId: null,
              action: AuditAction.CREATE,
              entityType: "MediaAssetVariant",
              entityId: variant.id,
              after: variant as unknown as Prisma.InputJsonObject,
              metadata: {
                source: "asset_optimization_worker",
                mediaAssetId: currentMedia.id,
                variantName: variant.name,
                mode: "local_copy_placeholder",
              },
            },
            select: { id: true },
          });

          created.push({
            name: variant.name as AssetOptimizationVariantName,
            storageKey: variant.storageKey,
            url: variant.url,
            mimeType: variant.mimeType,
            width: variant.width,
            height: variant.height,
          });
        }

        return created;
      });

      const result: AssetOptimizationResult = {
        mediaAssetId: currentMedia.id,
        tenantId: currentMedia.tenantId,
        projectId: currentMedia.projectId,
        status: createdVariants.length > 0 ? "success" : "skipped",
        createdVariants,
        existingVariants: toExistingVariantNames(currentMedia),
      };

      if (createdVariants.length === 0) {
        result.reason = "already_optimized";
      }

      return result;
    } catch (error) {
      await Promise.all(storedVariants.map((variant) => storage.deleteObject(variant.stored.storageKey).catch(() => undefined)));
      throw error;
    }
  } catch (error) {
    const workerError = normalizeWorkerError(error);
    const projectId = media?.projectId ?? null;

    await recordAssetOptimizationFailure(client, tenantId, mediaAssetId, projectId, workerError).catch(() => undefined);

    return {
      mediaAssetId,
      tenantId,
      projectId,
      status: "failed",
      errorCode: workerError.code,
      errorMessage: workerError.message,
      createdVariants: [],
      existingVariants: media ? toExistingVariantNames(media) : [],
    };
  }
}

export async function processQueuedAssetOptimizations(
  options: { tenantId?: string; projectId?: string; limit?: number } = {},
  client: PrismaClientLike = prisma,
  storage: StorageAdapter = createStorageAdapter(),
): Promise<AssetOptimizationRunSummary> {
  const mediaAssets = await client.mediaAsset.findMany({
    where: {
      ...(options.tenantId ? { tenantId: options.tenantId } : {}),
      ...(options.projectId ? { projectId: options.projectId } : {}),
      provider: MediaStorageProvider.LOCAL,
      type: { in: [...optimizableTypes] },
      mimeType: { startsWith: "image/" },
    },
    orderBy: { createdAt: "asc" },
    take: options.limit ?? 10,
    select: {
      id: true,
      tenantId: true,
      projectId: true,
    },
  });
  const results = [];

  for (const media of mediaAssets) {
    void assetOptimizationJobEnvelope({
      tenantId: media.tenantId,
      projectId: media.projectId,
      mediaAssetId: media.id,
    });
    results.push(await processMediaAssetOptimization(media.tenantId, media.id, client, storage));
  }

  return {
    scanned: mediaAssets.length,
    succeeded: results.filter((result) => result.status === "success").length,
    skipped: results.filter((result) => result.status === "skipped").length,
    failed: results.filter((result) => result.status === "failed").length,
    results,
  };
}
