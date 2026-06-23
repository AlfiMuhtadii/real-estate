import { AuditAction, type Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { asObject, optionalString, optionalUuid, requiredSlug, requiredString } from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import { isPublicMediaMetadata } from "@/lib/security/media-visibility";

const publicGallerySelect = {
  id: true,
  projectId: true,
  slug: true,
  title: true,
  description: true,
  items: {
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      title: true,
      caption: true,
      sortOrder: true,
      mediaAsset: {
        select: {
          id: true,
          type: true,
          url: true,
          mimeType: true,
          title: true,
          altText: true,
          metadata: true,
          variants: {
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              width: true,
              height: true,
              url: true,
              mimeType: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.GallerySelect;

type PublicGalleryRecord = Prisma.GalleryGetPayload<{ select: typeof publicGallerySelect }>;

const dashboardGalleryItemSelect = {
  id: true,
  galleryId: true,
  mediaAssetId: true,
  title: true,
  caption: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  mediaAsset: {
    select: {
      id: true,
      projectId: true,
      type: true,
      url: true,
      mimeType: true,
      title: true,
      altText: true,
      sizeBytes: true,
      metadata: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.GalleryItemSelect;

const dashboardGallerySelect = {
  id: true,
  projectId: true,
  slug: true,
  title: true,
  description: true,
  createdAt: true,
  updatedAt: true,
  items: {
    orderBy: { sortOrder: "asc" },
    select: dashboardGalleryItemSelect,
  },
} satisfies Prisma.GallerySelect;

type DashboardGalleryRecord = Prisma.GalleryGetPayload<{ select: typeof dashboardGallerySelect }>;
type DashboardGalleryItemRecord = Prisma.GalleryItemGetPayload<{ select: typeof dashboardGalleryItemSelect }>;

export type DashboardGalleryDto = DashboardGalleryRecord;
export type DashboardGalleryItemDto = DashboardGalleryItemRecord;

export type DashboardGalleryCreateInput = {
  projectId: string;
  title: string;
  slug: string;
  description: string | null;
};

export type DashboardGalleryUpdateInput = {
  title?: string;
  slug?: string;
  description?: string | null;
};

export type DashboardGalleryItemCreateInput = {
  mediaAssetId: string;
  title: string | null;
  caption: string | null;
  sortOrder: number;
};

export type DashboardGalleryItemUpdateInput = {
  title?: string | null;
  caption?: string | null;
  sortOrder?: number;
};

export type DashboardGalleryReorderInput = {
  itemIds: string[];
};

function hasOwn(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function requiredUuid(value: unknown, fieldName: string) {
  const normalized = optionalUuid(value, fieldName);

  if (!normalized) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  return normalized;
}

function optionalInteger(value: unknown, fieldName: string, fallback?: number) {
  if (value === undefined || value === null || value === "") {
    return fallback ?? null;
  }

  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 10_000) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an integer.`, 400);
  }

  return value;
}

function requiredUuidArray(value: unknown, fieldName: string) {
  if (!Array.isArray(value)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an array.`, 400);
  }

  const ids = value.map((item, index) => requiredUuid(item, `${fieldName}[${index}]`));

  if (ids.length === 0) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must include at least one item.`, 400);
  }

  if (new Set(ids).size !== ids.length) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must not contain duplicates.`, 400);
  }

  return ids;
}

function normalizeGalleryMutationError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    throw new ApiError("VALIDATION_ERROR", "Gallery slug or media item already exists in this scope.", 400);
  }

  throw error;
}

async function requireProject(tx: Prisma.TransactionClient, tenantId: string, projectId: string) {
  const project = await tx.project.findFirst({
    where: { id: projectId, tenantId },
    select: { id: true },
  });

  if (!project) {
    throw new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404);
  }

  return project;
}

async function requireGallery(tx: Prisma.TransactionClient, tenantId: string, galleryId: string) {
  const gallery = await tx.gallery.findFirst({
    where: { id: galleryId, tenantId },
    select: dashboardGallerySelect,
  });

  if (!gallery) {
    throw new ApiError("GALLERY_NOT_FOUND", "Gallery was not found.", 404);
  }

  return gallery;
}

async function requireGalleryItem(
  tx: Prisma.TransactionClient,
  tenantId: string,
  galleryId: string,
  itemId: string,
) {
  const item = await tx.galleryItem.findFirst({
    where: { id: itemId, tenantId, galleryId },
    select: dashboardGalleryItemSelect,
  });

  if (!item) {
    throw new ApiError("GALLERY_ITEM_NOT_FOUND", "Gallery item was not found.", 404);
  }

  return item;
}

async function requireMediaAssetForGallery(
  tx: Prisma.TransactionClient,
  tenantId: string,
  projectId: string,
  mediaAssetId: string,
) {
  const mediaAsset = await tx.mediaAsset.findFirst({
    where: {
      id: mediaAssetId,
      tenantId,
      OR: [{ projectId }, { projectId: null }],
    },
    select: { id: true },
  });

  if (!mediaAsset) {
    throw new ApiError("MEDIA_NOT_FOUND", "Media asset was not found for this gallery project.", 404);
  }

  return mediaAsset;
}

export function parseDashboardGalleryCreateInput(value: unknown): DashboardGalleryCreateInput {
  const body = asObject(value);

  return {
    projectId: requiredUuid(body.projectId, "projectId"),
    title: requiredString(body.title, "title", 160),
    slug: requiredSlug(body.slug, "slug", 120),
    description: optionalString(body.description, "description", 2000),
  };
}

export function parseDashboardGalleryUpdateInput(value: unknown): DashboardGalleryUpdateInput {
  const body = asObject(value);
  const input: DashboardGalleryUpdateInput = {};

  if (hasOwn(body, "title")) input.title = requiredString(body.title, "title", 160);
  if (hasOwn(body, "slug")) input.slug = requiredSlug(body.slug, "slug", 120);
  if (hasOwn(body, "description")) input.description = optionalString(body.description, "description", 2000);

  if (Object.keys(input).length === 0) {
    throw new ApiError("VALIDATION_ERROR", "At least one gallery field is required.", 400);
  }

  return input;
}

export function parseDashboardGalleryItemCreateInput(value: unknown): DashboardGalleryItemCreateInput {
  const body = asObject(value);

  return {
    mediaAssetId: requiredUuid(body.mediaAssetId, "mediaAssetId"),
    title: optionalString(body.title, "title", 160),
    caption: optionalString(body.caption, "caption", 1000),
    sortOrder: optionalInteger(body.sortOrder, "sortOrder", 0) ?? 0,
  };
}

export function parseDashboardGalleryItemUpdateInput(value: unknown): DashboardGalleryItemUpdateInput {
  const body = asObject(value);
  const input: DashboardGalleryItemUpdateInput = {};

  if (hasOwn(body, "title")) input.title = optionalString(body.title, "title", 160);
  if (hasOwn(body, "caption")) input.caption = optionalString(body.caption, "caption", 1000);
  if (hasOwn(body, "sortOrder")) input.sortOrder = optionalInteger(body.sortOrder, "sortOrder") ?? 0;

  if (Object.keys(input).length === 0) {
    throw new ApiError("VALIDATION_ERROR", "At least one gallery item field is required.", 400);
  }

  return input;
}

export function parseDashboardGalleryReorderInput(value: unknown): DashboardGalleryReorderInput {
  const body = asObject(value);

  return {
    itemIds: requiredUuidArray(body.itemIds, "itemIds"),
  };
}

function isStaticOrExternalUrl(url: string): boolean {
  return url.startsWith("/demo/") || url.startsWith("http://") || url.startsWith("https://");
}

function resolvePublicMediaUrl(rawUrl: string, mediaId: string, slug: string | undefined): string {
  if (!slug || isStaticOrExternalUrl(rawUrl)) return rawUrl;
  return `/api/public/projects/${encodeURIComponent(slug)}/media/${encodeURIComponent(mediaId)}`;
}

function resolvePublicVariantUrl(
  rawUrl: string,
  mediaId: string,
  variantName: string,
  slug: string | undefined,
): string {
  if (!slug || isStaticOrExternalUrl(rawUrl)) return rawUrl;
  return `/api/public/projects/${encodeURIComponent(slug)}/media/${encodeURIComponent(mediaId)}?variant=${encodeURIComponent(variantName)}`;
}

export function toPublicGalleryDetail(gallery: PublicGalleryRecord, projectSlug?: string) {
  return {
    id: gallery.id,
    projectId: gallery.projectId,
    slug: gallery.slug,
    title: gallery.title,
    description: gallery.description,
    items: gallery.items.filter((item) => isPublicMediaMetadata(item.mediaAsset.metadata)).map((item) => {
      const mediaId = item.mediaAsset.id;
      return {
        id: item.id,
        title: item.title,
        caption: item.caption,
        sortOrder: item.sortOrder,
        media: {
          id: mediaId,
          type: item.mediaAsset.type,
          url: resolvePublicMediaUrl(item.mediaAsset.url, mediaId, projectSlug),
          mimeType: item.mediaAsset.mimeType,
          title: item.mediaAsset.title,
          altText: item.mediaAsset.altText,
          variants: item.mediaAsset.variants.map((v) => ({
            ...v,
            url: resolvePublicVariantUrl(v.url, mediaId, v.name, projectSlug),
          })),
        },
      };
    }),
  };
}

export type PublicGalleryDetail = ReturnType<typeof toPublicGalleryDetail>;

export async function getPublicProjectGalleryById(
  tenantId: string,
  projectId: string,
  galleryId: string,
  projectSlug?: string,
  client: PrismaClientLike = prisma,
): Promise<PublicGalleryDetail | null> {
  const gallery = await client.gallery.findFirst({
    where: {
      id: galleryId,
      tenantId,
      projectId,
    },
    select: publicGallerySelect,
  });

  return gallery ? toPublicGalleryDetail(gallery, projectSlug) : null;
}

export async function listDashboardGalleries(
  tenantId: string,
  projectId: string,
  client: PrismaClientLike = prisma,
): Promise<DashboardGalleryDto[]> {
  return client.gallery.findMany({
    where: {
      tenantId,
      projectId,
    },
    select: dashboardGallerySelect,
    orderBy: { createdAt: "desc" },
  });
}

export async function createDashboardGallery(
  tenantId: string,
  actorUserId: string,
  input: DashboardGalleryCreateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      await requireProject(tx, tenantId, input.projectId);

      const gallery = await tx.gallery.create({
        data: {
          tenantId,
          projectId: input.projectId,
          title: input.title,
          slug: input.slug,
          description: input.description,
        },
        select: dashboardGallerySelect,
      });

      await createAuditLog(tx, {
        tenantId,
        projectId: gallery.projectId,
        actorUserId,
        action: AuditAction.CREATE,
        entityType: "Gallery",
        entityId: gallery.id,
        after: toAuditJson(gallery),
        requestId,
        metadata: { source: "dashboard_gallery_create" },
      });

      return gallery;
    });
  } catch (error) {
    normalizeGalleryMutationError(error);
  }
}

export async function updateDashboardGallery(
  tenantId: string,
  actorUserId: string,
  galleryId: string,
  input: DashboardGalleryUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      const before = await requireGallery(tx, tenantId, galleryId);
      const data: Prisma.GalleryUncheckedUpdateInput = {};

      if ("title" in input) data.title = input.title;
      if ("slug" in input) data.slug = input.slug;
      if ("description" in input) data.description = input.description ?? null;

      const gallery = await tx.gallery.update({
        where: { id: before.id },
        data,
        select: dashboardGallerySelect,
      });

      await createAuditLog(tx, {
        tenantId,
        projectId: gallery.projectId,
        actorUserId,
        action: AuditAction.UPDATE,
        entityType: "Gallery",
        entityId: gallery.id,
        before: toAuditJson(before),
        after: toAuditJson(gallery),
        requestId,
        metadata: { source: "dashboard_gallery_update" },
      });

      return gallery;
    });
  } catch (error) {
    normalizeGalleryMutationError(error);
  }
}

export async function deleteDashboardGallery(
  tenantId: string,
  actorUserId: string,
  galleryId: string,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const before = await requireGallery(tx, tenantId, galleryId);
    const hotspotReferences = await tx.sceneHotspot.count({
      where: { tenantId, galleryId },
    });

    if (hotspotReferences > 0) {
      throw new ApiError("VALIDATION_ERROR", "Gallery is still linked to scene hotspots.", 400);
    }

    await tx.galleryItem.deleteMany({
      where: { tenantId, galleryId: before.id },
    });
    await tx.gallery.delete({
      where: { id: before.id },
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: before.projectId,
      actorUserId,
      action: AuditAction.DELETE,
      entityType: "Gallery",
      entityId: before.id,
      before: toAuditJson(before),
      requestId,
      metadata: { source: "dashboard_gallery_delete", deleteMode: "hard_if_unreferenced" },
    });

    return before;
  });
}

export async function attachDashboardGalleryItem(
  tenantId: string,
  actorUserId: string,
  galleryId: string,
  input: DashboardGalleryItemCreateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      const gallery = await requireGallery(tx, tenantId, galleryId);
      await requireMediaAssetForGallery(tx, tenantId, gallery.projectId, input.mediaAssetId);

      const item = await tx.galleryItem.create({
        data: {
          tenantId,
          galleryId: gallery.id,
          mediaAssetId: input.mediaAssetId,
          title: input.title,
          caption: input.caption,
          sortOrder: input.sortOrder,
        },
        select: dashboardGalleryItemSelect,
      });

      await createAuditLog(tx, {
        tenantId,
        projectId: gallery.projectId,
        actorUserId,
        action: AuditAction.CREATE,
        entityType: "GalleryItem",
        entityId: item.id,
        after: toAuditJson(item),
        requestId,
        metadata: { source: "dashboard_gallery_item_attach", galleryId: gallery.id },
      });

      return item;
    });
  } catch (error) {
    normalizeGalleryMutationError(error);
  }
}

export async function updateDashboardGalleryItem(
  tenantId: string,
  actorUserId: string,
  galleryId: string,
  itemId: string,
  input: DashboardGalleryItemUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const gallery = await requireGallery(tx, tenantId, galleryId);
    const before = await requireGalleryItem(tx, tenantId, gallery.id, itemId);
    const data: Prisma.GalleryItemUncheckedUpdateInput = {};

    if ("title" in input) data.title = input.title ?? null;
    if ("caption" in input) data.caption = input.caption ?? null;
    if ("sortOrder" in input) data.sortOrder = input.sortOrder;

    const item = await tx.galleryItem.update({
      where: { id: before.id },
      data,
      select: dashboardGalleryItemSelect,
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: gallery.projectId,
      actorUserId,
      action: AuditAction.UPDATE,
      entityType: "GalleryItem",
      entityId: item.id,
      before: toAuditJson(before),
      after: toAuditJson(item),
      requestId,
      metadata: { source: "dashboard_gallery_item_update", galleryId: gallery.id },
    });

    return item;
  });
}

export async function deleteDashboardGalleryItem(
  tenantId: string,
  actorUserId: string,
  galleryId: string,
  itemId: string,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const gallery = await requireGallery(tx, tenantId, galleryId);
    const before = await requireGalleryItem(tx, tenantId, gallery.id, itemId);

    await tx.galleryItem.delete({
      where: { id: before.id },
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: gallery.projectId,
      actorUserId,
      action: AuditAction.DELETE,
      entityType: "GalleryItem",
      entityId: before.id,
      before: toAuditJson(before),
      requestId,
      metadata: { source: "dashboard_gallery_item_detach", galleryId: gallery.id },
    });

    return before;
  });
}

export async function reorderDashboardGalleryItems(
  tenantId: string,
  actorUserId: string,
  galleryId: string,
  input: DashboardGalleryReorderInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const gallery = await requireGallery(tx, tenantId, galleryId);
    const beforeItems = await tx.galleryItem.findMany({
      where: { tenantId, galleryId: gallery.id, id: { in: input.itemIds } },
      orderBy: { sortOrder: "asc" },
      select: { id: true, sortOrder: true },
    });

    if (beforeItems.length !== input.itemIds.length) {
      throw new ApiError("VALIDATION_ERROR", "All itemIds must belong to this gallery.", 400);
    }

    for (const [index, itemId] of input.itemIds.entries()) {
      await tx.galleryItem.update({
        where: { id: itemId },
        data: { sortOrder: index },
        select: { id: true },
      });
    }

    const reorderedGallery = await tx.gallery.findFirst({
      where: { id: gallery.id, tenantId },
      select: dashboardGallerySelect,
    });

    if (!reorderedGallery) {
      throw new ApiError("GALLERY_NOT_FOUND", "Gallery was not found.", 404);
    }

    await createAuditLog(tx, {
      tenantId,
      projectId: gallery.projectId,
      actorUserId,
      action: AuditAction.UPDATE,
      entityType: "Gallery",
      entityId: gallery.id,
      before: toAuditJson({ items: beforeItems }),
      after: toAuditJson({ itemIds: input.itemIds }),
      requestId,
      metadata: { source: "dashboard_gallery_items_reorder" },
    });

    return reorderedGallery;
  });
}
