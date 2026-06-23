import { AuditAction, Prisma } from "@prisma/client";
import { optionalJsonObject, requiredJsonObjectOrArray } from "@/lib/api/json";
import { ApiError } from "@/lib/api/response";
import {
  asObject,
  optionalBoolean,
  optionalUuid,
  requiredString,
} from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

const dashboardHotspotSelect = {
  id: true,
  projectId: true,
  sceneConfigId: true,
  roomId: true,
  unitId: true,
  galleryId: true,
  label: true,
  kind: true,
  position: true,
  payload: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SceneHotspotSelect;

export type DashboardHotspotDto = Prisma.SceneHotspotGetPayload<{ select: typeof dashboardHotspotSelect }>;

export type DashboardHotspotCreateInput = {
  projectId: string;
  sceneConfigId: string | null;
  roomId: string | null;
  unitId: string | null;
  galleryId: string | null;
  label: string;
  kind: string;
  position: Prisma.InputJsonValue;
  payload: Prisma.InputJsonObject | null;
  sortOrder: number;
  isActive: boolean;
};

export type DashboardHotspotUpdateInput = {
  sceneConfigId?: string | null;
  roomId?: string | null;
  unitId?: string | null;
  galleryId?: string | null;
  label?: string;
  kind?: string;
  position?: Prisma.InputJsonValue;
  payload?: Prisma.InputJsonObject | null;
  sortOrder?: number;
  isActive?: boolean;
};

type HotspotRefs = {
  sceneConfigId?: string | null;
  roomId?: string | null;
  unitId?: string | null;
  galleryId?: string | null;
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

  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an integer.`, 400);
  }

  return value;
}

function requiredBoolean(value: unknown, fieldName: string) {
  const normalized = optionalBoolean(value, fieldName);

  if (normalized === null) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  return normalized;
}

async function resolveSceneConfig(
  tx: Prisma.TransactionClient,
  tenantId: string,
  projectId: string,
  sceneConfigId: string | null | undefined,
) {
  const sceneConfig = await tx.sceneConfig.findFirst({
    where: {
      tenantId,
      projectId,
      ...(sceneConfigId ? { id: sceneConfigId } : {}),
    },
    orderBy: [{ currentVersion: "desc" }, { createdAt: "desc" }],
    select: { id: true, projectId: true },
  });

  if (!sceneConfig) {
    throw new ApiError("SCENE_NOT_FOUND", "Scene was not found.", 404);
  }

  return sceneConfig;
}

async function assertProjectScopedReference(
  tx: Prisma.TransactionClient,
  model: "room" | "unit" | "gallery",
  tenantId: string,
  projectId: string,
  id: string | null | undefined,
) {
  if (!id) {
    return;
  }

  const found =
    model === "room"
      ? await tx.room.findFirst({ where: { id, tenantId, projectId }, select: { id: true } })
      : model === "unit"
        ? await tx.unit.findFirst({ where: { id, tenantId, projectId }, select: { id: true } })
        : await tx.gallery.findFirst({ where: { id, tenantId, projectId }, select: { id: true } });

  if (!found) {
    throw new ApiError("VALIDATION_ERROR", `${model}Id does not belong to this project.`, 400);
  }
}

async function assertHotspotReferences(
  tx: Prisma.TransactionClient,
  tenantId: string,
  projectId: string,
  refs: HotspotRefs,
) {
  if (refs.sceneConfigId !== undefined) {
    await resolveSceneConfig(tx, tenantId, projectId, refs.sceneConfigId);
  }

  await assertProjectScopedReference(tx, "room", tenantId, projectId, refs.roomId);
  await assertProjectScopedReference(tx, "unit", tenantId, projectId, refs.unitId);
  await assertProjectScopedReference(tx, "gallery", tenantId, projectId, refs.galleryId);
}

export function parseDashboardHotspotCreateInput(value: unknown): DashboardHotspotCreateInput {
  const body = asObject(value);
  const isActive = optionalBoolean(body.isActive, "isActive");

  return {
    projectId: requiredUuid(body.projectId, "projectId"),
    sceneConfigId: optionalUuid(body.sceneConfigId, "sceneConfigId"),
    roomId: optionalUuid(body.roomId, "roomId"),
    unitId: optionalUuid(body.unitId, "unitId"),
    galleryId: optionalUuid(body.galleryId, "galleryId"),
    label: requiredString(body.label, "label", 160),
    kind: requiredString(body.kind, "kind", 80),
    position: requiredJsonObjectOrArray(body.position, "position"),
    payload: optionalJsonObject(body.payload, "payload"),
    sortOrder: optionalInteger(body.sortOrder, "sortOrder", 0) ?? 0,
    isActive: isActive ?? true,
  };
}

export function parseDashboardHotspotUpdateInput(value: unknown): DashboardHotspotUpdateInput {
  const body = asObject(value);
  const input: DashboardHotspotUpdateInput = {};

  if (hasOwn(body, "sceneConfigId")) input.sceneConfigId = optionalUuid(body.sceneConfigId, "sceneConfigId");
  if (hasOwn(body, "roomId")) input.roomId = optionalUuid(body.roomId, "roomId");
  if (hasOwn(body, "unitId")) input.unitId = optionalUuid(body.unitId, "unitId");
  if (hasOwn(body, "galleryId")) input.galleryId = optionalUuid(body.galleryId, "galleryId");
  if (hasOwn(body, "label")) input.label = requiredString(body.label, "label", 160);
  if (hasOwn(body, "kind")) input.kind = requiredString(body.kind, "kind", 80);
  if (hasOwn(body, "position")) input.position = requiredJsonObjectOrArray(body.position, "position");
  if (hasOwn(body, "payload")) input.payload = optionalJsonObject(body.payload, "payload");
  if (hasOwn(body, "sortOrder")) input.sortOrder = optionalInteger(body.sortOrder, "sortOrder") ?? 0;
  if (hasOwn(body, "isActive")) input.isActive = requiredBoolean(body.isActive, "isActive");

  if (Object.keys(input).length === 0) {
    throw new ApiError("VALIDATION_ERROR", "At least one hotspot field is required.", 400);
  }

  return input;
}

export async function createDashboardHotspot(
  tenantId: string,
  actorUserId: string,
  input: DashboardHotspotCreateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const sceneConfig = await resolveSceneConfig(tx, tenantId, input.projectId, input.sceneConfigId);

    await assertHotspotReferences(tx, tenantId, sceneConfig.projectId, {
      roomId: input.roomId,
      unitId: input.unitId,
      galleryId: input.galleryId,
    });

    const data: Prisma.SceneHotspotUncheckedCreateInput = {
      tenantId,
      projectId: sceneConfig.projectId,
      sceneConfigId: sceneConfig.id,
      roomId: input.roomId,
      unitId: input.unitId,
      galleryId: input.galleryId,
      label: input.label,
      kind: input.kind,
      position: input.position,
      sortOrder: input.sortOrder,
      isActive: input.isActive,
    };

    if (input.payload !== null) {
      data.payload = input.payload;
    }

    const hotspot = await tx.sceneHotspot.create({
      data,
      select: dashboardHotspotSelect,
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: hotspot.projectId,
      actorUserId,
      action: AuditAction.CREATE,
      entityType: "SceneHotspot",
      entityId: hotspot.id,
      after: toAuditJson(hotspot),
      requestId,
      metadata: { source: "dashboard_hotspot_create" },
    });

    return hotspot;
  });
}

export async function updateDashboardHotspot(
  tenantId: string,
  actorUserId: string,
  hotspotId: string,
  input: DashboardHotspotUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const before = await tx.sceneHotspot.findFirst({
      where: { id: hotspotId, tenantId },
      select: dashboardHotspotSelect,
    });

    if (!before) {
      throw new ApiError("HOTSPOT_NOT_FOUND", "Hotspot was not found.", 404);
    }

    await assertHotspotReferences(tx, tenantId, before.projectId, input);

    const data: Prisma.SceneHotspotUncheckedUpdateInput = {};

    if ("sceneConfigId" in input) data.sceneConfigId = input.sceneConfigId ?? before.sceneConfigId;
    if ("roomId" in input) data.roomId = input.roomId ?? null;
    if ("unitId" in input) data.unitId = input.unitId ?? null;
    if ("galleryId" in input) data.galleryId = input.galleryId ?? null;
    if ("label" in input) data.label = input.label;
    if ("kind" in input) data.kind = input.kind;
    if ("position" in input) data.position = input.position;
    if ("payload" in input) data.payload = input.payload ?? Prisma.DbNull;
    if ("sortOrder" in input) data.sortOrder = input.sortOrder;
    if ("isActive" in input) data.isActive = input.isActive;

    const hotspot = await tx.sceneHotspot.update({
      where: { id: before.id },
      data,
      select: dashboardHotspotSelect,
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: hotspot.projectId,
      actorUserId,
      action: AuditAction.UPDATE,
      entityType: "SceneHotspot",
      entityId: hotspot.id,
      before: toAuditJson(before),
      after: toAuditJson(hotspot),
      requestId,
      metadata: { source: "dashboard_hotspot_update" },
    });

    return hotspot;
  });
}

export async function deleteDashboardHotspot(
  tenantId: string,
  actorUserId: string,
  hotspotId: string,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const before = await tx.sceneHotspot.findFirst({
      where: { id: hotspotId, tenantId },
      select: dashboardHotspotSelect,
    });

    if (!before) {
      throw new ApiError("HOTSPOT_NOT_FOUND", "Hotspot was not found.", 404);
    }

    const hotspot = await tx.sceneHotspot.update({
      where: { id: before.id },
      data: { isActive: false },
      select: dashboardHotspotSelect,
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: hotspot.projectId,
      actorUserId,
      action: AuditAction.DELETE,
      entityType: "SceneHotspot",
      entityId: hotspot.id,
      before: toAuditJson(before),
      after: toAuditJson(hotspot),
      requestId,
      metadata: { source: "dashboard_hotspot_delete", deleteMode: "soft" },
    });

    return hotspot;
  });
}
