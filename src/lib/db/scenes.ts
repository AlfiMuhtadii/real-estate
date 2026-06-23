import { ApprovalStatus, AuditAction, type Prisma } from "@prisma/client";
import { requiredJsonObject } from "@/lib/api/json";
import { ApiError } from "@/lib/api/response";
import { asObject, requiredString } from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

type JsonObject = Record<string, unknown>;

const sceneConfigSelect = {
  id: true,
  projectId: true,
  name: true,
  style: true,
  status: true,
  currentVersion: true,
  config: true,
  updatedAt: true,
  hotspots: {
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      roomId: true,
      unitId: true,
      galleryId: true,
      label: true,
      kind: true,
      position: true,
      payload: true,
      sortOrder: true,
    },
  },
  cameraPaths: {
    orderBy: { key: "asc" },
    select: {
      id: true,
      key: true,
      name: true,
      path: true,
      durationMs: true,
      isDefault: true,
    },
  },
} satisfies Prisma.SceneConfigSelect;

export type ScenePayload = {
  scene: JsonObject & {
    id: string;
    projectId: string;
    name: string;
    style: string;
    status: string;
    currentVersion: number;
    updatedAt: Date;
  };
  objects: unknown[];
  hotspots: Array<{
    id: string;
    roomId: string | null;
    unitId: string | null;
    galleryId: string | null;
    label: string;
    kind: string;
    position: Prisma.JsonValue;
    payload: Prisma.JsonValue | null;
    sortOrder: number;
  }>;
  cameraPaths: Array<{
    id: string;
    key: string;
    name: string;
    path: Prisma.JsonValue;
    durationMs: number;
    isDefault: boolean;
  }>;
};

export type DashboardSceneConfigUpdateInput = {
  name?: string;
  style?: string;
  status?: ApprovalStatus;
  config?: Prisma.InputJsonObject;
};

function asJsonObject(value: Prisma.JsonValue): JsonObject {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value as JsonObject;
}

function asJsonArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function hasOwn(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function parseApprovalStatus(value: unknown, fieldName: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  const normalized = value.trim().toUpperCase();

  if (!Object.values(ApprovalStatus).includes(normalized as ApprovalStatus)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is not supported.`, 400, {
      allowed: Object.values(ApprovalStatus),
    });
  }

  return normalized as ApprovalStatus;
}

function auditSceneConfigSnapshot(sceneConfig: {
  id: string;
  projectId: string;
  name: string;
  style: string;
  status: ApprovalStatus;
  currentVersion: number;
  config: Prisma.JsonValue;
}) {
  return {
    id: sceneConfig.id,
    projectId: sceneConfig.projectId,
    name: sceneConfig.name,
    style: sceneConfig.style,
    status: sceneConfig.status,
    currentVersion: sceneConfig.currentVersion,
    config: sceneConfig.config,
  };
}

export function parseDashboardSceneConfigUpdateInput(value: unknown): DashboardSceneConfigUpdateInput {
  const body = asObject(value);
  const input: DashboardSceneConfigUpdateInput = {};

  if (hasOwn(body, "name")) input.name = requiredString(body.name, "name", 160);
  if (hasOwn(body, "style")) input.style = requiredString(body.style, "style", 80);
  if (hasOwn(body, "status")) input.status = parseApprovalStatus(body.status, "status");
  if (hasOwn(body, "config")) input.config = requiredJsonObject(body.config, "config");

  if (Object.keys(input).length === 0) {
    throw new ApiError("VALIDATION_ERROR", "At least one scene config field is required.", 400);
  }

  return input;
}

export function toScenePayload(
  sceneConfig: Prisma.SceneConfigGetPayload<{ select: typeof sceneConfigSelect }>,
): ScenePayload {
  const config = asJsonObject(sceneConfig.config);
  const sceneOverrides = asJsonObject(config.scene as Prisma.JsonValue);

  return {
    scene: {
      ...sceneOverrides,
      id: sceneConfig.id,
      projectId: sceneConfig.projectId,
      name: sceneConfig.name,
      style: sceneConfig.style,
      status: sceneConfig.status,
      currentVersion: sceneConfig.currentVersion,
      updatedAt: sceneConfig.updatedAt,
    },
    objects: asJsonArray(config.objects),
    hotspots: sceneConfig.hotspots,
    cameraPaths: sceneConfig.cameraPaths,
  };
}

export async function getScenePayloadByProjectId(
  tenantId: string,
  projectId: string,
  client: PrismaClientLike = prisma,
) {
  const sceneConfig = await client.sceneConfig.findFirst({
    where: { tenantId, projectId },
    orderBy: [{ currentVersion: "desc" }, { createdAt: "desc" }],
    select: sceneConfigSelect,
  });

  return sceneConfig ? toScenePayload(sceneConfig) : null;
}

export async function getScenePayloadByProjectSlug(
  tenantId: string,
  projectSlug: string,
  client: PrismaClientLike = prisma,
) {
  const project = await client.project.findFirst({
    where: {
      tenantId,
      slug: projectSlug,
      status: "PUBLISHED",
    },
    select: { id: true },
  });

  if (!project) {
    return null;
  }

  return getScenePayloadByProjectId(tenantId, project.id, client);
}

export async function updateDashboardSceneConfig(
  tenantId: string,
  actorUserId: string,
  projectId: string,
  input: DashboardSceneConfigUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const before = await tx.sceneConfig.findFirst({
      where: { tenantId, projectId },
      orderBy: [{ currentVersion: "desc" }, { createdAt: "desc" }],
      select: sceneConfigSelect,
    });

    if (!before) {
      throw new ApiError("SCENE_NOT_FOUND", "Scene was not found.", 404);
    }

    const data: Prisma.SceneConfigUncheckedUpdateInput = {
      currentVersion: before.currentVersion + 1,
    };

    if ("name" in input) data.name = input.name;
    if ("style" in input) data.style = input.style;
    if ("status" in input) data.status = input.status;
    if ("config" in input) data.config = input.config;

    const sceneConfig = await tx.sceneConfig.update({
      where: { id: before.id },
      data,
      select: sceneConfigSelect,
    });

    const snapshot = auditSceneConfigSnapshot(sceneConfig);

    await tx.sceneConfigVersion.create({
      data: {
        tenantId,
        sceneConfigId: sceneConfig.id,
        versionNumber: sceneConfig.currentVersion,
        snapshot: toAuditJson(snapshot),
        createdByUserId: actorUserId,
      },
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: sceneConfig.projectId,
      actorUserId,
      action:
        before.status !== ApprovalStatus.PUBLISHED && sceneConfig.status === ApprovalStatus.PUBLISHED
          ? AuditAction.PUBLISH
          : AuditAction.UPDATE,
      entityType: "SceneConfig",
      entityId: sceneConfig.id,
      before: toAuditJson(auditSceneConfigSnapshot(before)),
      after: toAuditJson(snapshot),
      requestId,
      metadata: { source: "dashboard_scene_config_update" },
    });

    return toScenePayload(sceneConfig);
  });
}
