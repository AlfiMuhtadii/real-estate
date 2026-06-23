import { AuditAction, MediaAssetType, MediaStorageProvider, Prisma } from "@prisma/client";
import { optionalJsonObject } from "@/lib/api/json";
import { ApiError } from "@/lib/api/response";
import { asObject, optionalString, optionalUuid, requiredString } from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import {
  MEDIA_VISIBILITY,
  isPublicMediaMetadata,
  normalizeMediaVisibilityMetadata,
} from "@/lib/security/media-visibility";

const dashboardMediaAssetSelect = {
  id: true,
  projectId: true,
  type: true,
  provider: true,
  storageKey: true,
  url: true,
  mimeType: true,
  title: true,
  altText: true,
  sizeBytes: true,
  metadata: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.MediaAssetSelect;

export type DashboardMediaAssetDto = Prisma.MediaAssetGetPayload<{ select: typeof dashboardMediaAssetSelect }>;

const mediaFileReferenceSelect = {
  id: true,
  tenantId: true,
  projectId: true,
  provider: true,
  storageKey: true,
  mimeType: true,
  sizeBytes: true,
  metadata: true,
} satisfies Prisma.MediaAssetSelect;

const mediaVariantFileReferenceSelect = {
  id: true,
  tenantId: true,
  mediaAssetId: true,
  name: true,
  storageKey: true,
  mimeType: true,
  mediaAsset: {
    select: {
      id: true,
      tenantId: true,
      projectId: true,
      provider: true,
      sizeBytes: true,
      metadata: true,
    },
  },
} satisfies Prisma.MediaAssetVariantSelect;

export type MediaFileReference = {
  id: string;
  tenantId: string;
  projectId: string | null;
  provider: MediaStorageProvider;
  storageKey: string;
  mimeType: string | null;
  sizeBytes: number | null;
  variantName: string | null;
};

export type DashboardMediaAssetUpdateInput = {
  projectId?: string | null;
  type?: MediaAssetType;
  mimeType?: string | null;
  title?: string | null;
  altText?: string | null;
  sizeBytes?: number | null;
  metadata?: Prisma.InputJsonObject | null;
};

export type DashboardMediaAssetCreateInput = {
  projectId: string | null;
  type: MediaAssetType;
  provider: MediaStorageProvider;
  storageKey: string;
  url: string;
  mimeType: string;
  title: string | null;
  altText: string | null;
  sizeBytes: number;
  metadata: Prisma.InputJsonObject | null;
};

function hasOwn(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function parseMediaAssetType(value: unknown, fieldName: string) {
  const normalized = requiredString(value, fieldName, 40).toUpperCase();

  if (!Object.values(MediaAssetType).includes(normalized as MediaAssetType)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is not supported.`, 400, {
      allowed: Object.values(MediaAssetType),
    });
  }

  return normalized as MediaAssetType;
}

function optionalInteger(value: unknown, fieldName: string) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a non-negative integer.`, 400);
  }

  return value;
}

export function parseMediaVariantName(value: string | null) {
  if (value === null || value.trim() === "") {
    return null;
  }

  const normalized = value.trim();

  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(normalized)) {
    throw new ApiError("VALIDATION_ERROR", "variant must be a safe variant name.", 400);
  }

  return normalized;
}

function toMediaFileReference(
  media: Prisma.MediaAssetGetPayload<{ select: typeof mediaFileReferenceSelect }>,
): MediaFileReference {
  return {
    id: media.id,
    tenantId: media.tenantId,
    projectId: media.projectId,
    provider: media.provider,
    storageKey: media.storageKey,
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes,
    variantName: null,
  };
}

function toVariantFileReference(
  variant: Prisma.MediaAssetVariantGetPayload<{ select: typeof mediaVariantFileReferenceSelect }>,
): MediaFileReference {
  return {
    id: variant.id,
    tenantId: variant.tenantId,
    projectId: variant.mediaAsset.projectId,
    provider: variant.mediaAsset.provider,
    storageKey: variant.storageKey,
    mimeType: variant.mimeType,
    sizeBytes: null,
    variantName: variant.name,
  };
}

async function assertProjectScope(
  tx: Prisma.TransactionClient,
  tenantId: string,
  projectId: string | null | undefined,
) {
  if (!projectId) {
    return;
  }

  const project = await tx.project.findFirst({
    where: { id: projectId, tenantId },
    select: { id: true },
  });

  if (!project) {
    throw new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404);
  }
}

function normalizeMediaAssetMutationError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    throw new ApiError("VALIDATION_ERROR", "Media storage key already exists in this tenant.", 400);
  }

  throw error;
}

export function parseDashboardMediaAssetUpdateInput(value: unknown): DashboardMediaAssetUpdateInput {
  const body = asObject(value);
  const input: DashboardMediaAssetUpdateInput = {};

  if (hasOwn(body, "projectId")) input.projectId = optionalUuid(body.projectId, "projectId");
  if (hasOwn(body, "type")) input.type = parseMediaAssetType(body.type, "type");
  if (hasOwn(body, "mimeType")) input.mimeType = optionalString(body.mimeType, "mimeType", 120);
  if (hasOwn(body, "title")) input.title = optionalString(body.title, "title", 160);
  if (hasOwn(body, "altText")) input.altText = optionalString(body.altText, "altText", 300);
  if (hasOwn(body, "sizeBytes")) input.sizeBytes = optionalInteger(body.sizeBytes, "sizeBytes");
  if (hasOwn(body, "metadata")) {
    const metadata = optionalJsonObject(body.metadata, "metadata");
    input.metadata = metadata ? normalizeMediaVisibilityMetadata(metadata) : null;
  }

  if (Object.keys(input).length === 0) {
    throw new ApiError("VALIDATION_ERROR", "At least one media field is required.", 400);
  }

  return input;
}

export async function createDashboardMediaAsset(
  tenantId: string,
  actorUserId: string,
  input: DashboardMediaAssetCreateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      await assertProjectScope(tx, tenantId, input.projectId);

      const metadata = normalizeMediaVisibilityMetadata(input.metadata, MEDIA_VISIBILITY.PRIVATE);

      const media = await tx.mediaAsset.create({
        data: {
          tenantId,
          projectId: input.projectId,
          type: input.type,
          provider: input.provider,
          storageKey: input.storageKey,
          url: input.url,
          mimeType: input.mimeType,
          title: input.title,
          altText: input.altText,
          sizeBytes: input.sizeBytes,
          metadata,
        },
        select: dashboardMediaAssetSelect,
      });

      await createAuditLog(tx, {
        tenantId,
        projectId: media.projectId,
        actorUserId,
        action: AuditAction.CREATE,
        entityType: "MediaAsset",
        entityId: media.id,
        after: toAuditJson(media),
        requestId,
        metadata: { source: "dashboard_media_upload" },
      });

      return media;
    });
  } catch (error) {
    normalizeMediaAssetMutationError(error);
  }
}

export async function getDashboardMediaFileReference(
  tenantId: string,
  mediaAssetId: string,
  variantName: string | null = null,
  client: PrismaClientLike = prisma,
): Promise<MediaFileReference | null> {
  if (variantName) {
    const variant = await client.mediaAssetVariant.findFirst({
      where: {
        tenantId,
        mediaAssetId,
        name: variantName,
        mediaAsset: {
          tenantId,
        },
      },
      select: mediaVariantFileReferenceSelect,
    });

    return variant ? toVariantFileReference(variant) : null;
  }

  const media = await client.mediaAsset.findFirst({
    where: { id: mediaAssetId, tenantId },
    select: mediaFileReferenceSelect,
  });

  return media ? toMediaFileReference(media) : null;
}

export async function getPublicProjectMediaFileReference(
  tenantId: string,
  projectId: string,
  mediaAssetId: string,
  variantName: string | null = null,
  client: PrismaClientLike = prisma,
): Promise<MediaFileReference | null> {
  const projectScope = {
    OR: [{ projectId }, { projectId: null }],
  };

  if (variantName) {
    const variant = await client.mediaAssetVariant.findFirst({
      where: {
        tenantId,
        mediaAssetId,
        name: variantName,
        mediaAsset: {
          tenantId,
          ...projectScope,
        },
      },
      select: mediaVariantFileReferenceSelect,
    });

    if (!variant || !isPublicMediaMetadata(variant.mediaAsset.metadata)) {
      return null;
    }

    return toVariantFileReference(variant);
  }

  const media = await client.mediaAsset.findFirst({
    where: {
      id: mediaAssetId,
      tenantId,
      ...projectScope,
    },
    select: mediaFileReferenceSelect,
  });

  if (!media || !isPublicMediaMetadata(media.metadata)) {
    return null;
  }

  return toMediaFileReference(media);
}

export async function updateDashboardMediaAsset(
  tenantId: string,
  actorUserId: string,
  mediaAssetId: string,
  input: DashboardMediaAssetUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const before = await tx.mediaAsset.findFirst({
      where: { id: mediaAssetId, tenantId },
      select: dashboardMediaAssetSelect,
    });

    if (!before) {
      throw new ApiError("MEDIA_NOT_FOUND", "Media asset was not found.", 404);
    }

    await assertProjectScope(tx, tenantId, input.projectId);

    const data: Prisma.MediaAssetUncheckedUpdateInput = {};

    if ("projectId" in input) data.projectId = input.projectId ?? null;
    if ("type" in input) data.type = input.type;
    if ("mimeType" in input) data.mimeType = input.mimeType ?? null;
    if ("title" in input) data.title = input.title ?? null;
    if ("altText" in input) data.altText = input.altText ?? null;
    if ("sizeBytes" in input) data.sizeBytes = input.sizeBytes ?? null;
    if ("metadata" in input) data.metadata = input.metadata ?? Prisma.DbNull;

    const media = await tx.mediaAsset.update({
      where: { id: before.id },
      data,
      select: dashboardMediaAssetSelect,
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: media.projectId,
      actorUserId,
      action: AuditAction.UPDATE,
      entityType: "MediaAsset",
      entityId: media.id,
      before: toAuditJson(before),
      after: toAuditJson(media),
      requestId,
      metadata: { source: "dashboard_media_update" },
    });

    return media;
  });
}

export async function listDashboardMediaAssets(
  tenantId: string,
  projectId?: string | null,
  client: PrismaClientLike = prisma,
): Promise<DashboardMediaAssetDto[]> {
  return client.mediaAsset.findMany({
    where: {
      tenantId,
      ...(projectId !== undefined
        ? {
            OR: [
              { projectId },
              { projectId: null },
            ],
          }
        : {}),
    },
    select: dashboardMediaAssetSelect,
    orderBy: { createdAt: "desc" },
  });
}
