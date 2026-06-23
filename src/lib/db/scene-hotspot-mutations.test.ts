import { ApprovalStatus, AuditAction } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  parseDashboardSceneConfigUpdateInput,
  updateDashboardSceneConfig,
} from "@/lib/db/scenes";
import {
  createDashboardHotspot,
  deleteDashboardHotspot,
  parseDashboardHotspotCreateInput,
} from "@/lib/db/hotspots";
import type { PrismaClientLike } from "@/lib/db/prisma";

const tenantId = "tenant_1";
const userId = "user_1";
const projectId = "10000000-0000-4000-8000-000000000101";
const sceneConfigId = "10000000-0000-4000-8000-000000000601";
const hotspotId = "10000000-0000-4000-8000-000000000801";
const unitId = "10000000-0000-4000-8000-000000000701";
const now = new Date("2026-06-21T00:00:00.000Z");

function sceneConfigRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: sceneConfigId,
    projectId,
    name: "Blueprint Neon MVP",
    style: "blueprint_neon",
    status: ApprovalStatus.DRAFT,
    currentVersion: 1,
    config: {
      scene: { camera: { defaultPath: "arrival" } },
      objects: [],
    },
    updatedAt: now,
    hotspots: [],
    cameraPaths: [],
    ...overrides,
  };
}

function hotspotRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: hotspotId,
    projectId,
    sceneConfigId,
    roomId: null,
    unitId,
    galleryId: null,
    label: "Sky Suite",
    kind: "unit_detail",
    position: { x: 1, y: 2, z: 3 },
    payload: { panel: "unit" },
    sortOrder: 1,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe("scene and hotspot dashboard mutation services", () => {
  it("updates a tenant-scoped scene config with version snapshot and audit log", async () => {
    const operations: string[] = [];
    const before = sceneConfigRecord();
    const after = sceneConfigRecord({
      status: ApprovalStatus.PUBLISHED,
      currentVersion: 2,
      config: { scene: { accent: "gold" }, objects: [{ id: "tower" }] },
      updatedAt: new Date("2026-06-21T00:05:00.000Z"),
    });
    const tx = {
      sceneConfig: {
        findFirst: async (args: unknown) => {
          operations.push("sceneConfig.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { tenantId, projectId } }));
          return before;
        },
        update: async (args: unknown) => {
          operations.push("sceneConfig.update");
          expect(args).toEqual(
            expect.objectContaining({
              where: { id: sceneConfigId },
              data: expect.objectContaining({
                currentVersion: 2,
                status: ApprovalStatus.PUBLISHED,
              }),
            }),
          );
          return after;
        },
      },
      sceneConfigVersion: {
        create: async (args: unknown) => {
          operations.push("sceneConfigVersion.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                sceneConfigId,
                versionNumber: 2,
                createdByUserId: userId,
              }),
            }),
          );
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
                action: AuditAction.PUBLISH,
                entityType: "SceneConfig",
                entityId: sceneConfigId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const scene = await updateDashboardSceneConfig(
      tenantId,
      userId,
      projectId,
      parseDashboardSceneConfigUpdateInput({
        status: "published",
        config: { scene: { accent: "gold" }, objects: [{ id: "tower" }] },
      }),
      "req_1",
      client,
    );

    expect(scene.scene.currentVersion).toBe(2);
    expect(operations).toEqual([
      "sceneConfig.findFirst",
      "sceneConfig.update",
      "sceneConfigVersion.create",
      "auditLog.create",
    ]);
  });

  it("creates a hotspot inside tenant/project/scene scope with audit log", async () => {
    const operations: string[] = [];
    const tx = {
      sceneConfig: {
        findFirst: async () => {
          operations.push("sceneConfig.findFirst");
          return { id: sceneConfigId, projectId };
        },
      },
      unit: {
        findFirst: async (args: unknown) => {
          operations.push("unit.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: unitId, tenantId, projectId } }));
          return { id: unitId };
        },
      },
      sceneHotspot: {
        create: async (args: unknown) => {
          operations.push("sceneHotspot.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                sceneConfigId,
                unitId,
                label: "Sky Suite",
              }),
            }),
          );
          return hotspotRecord();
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
                entityType: "SceneHotspot",
                entityId: hotspotId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const hotspot = await createDashboardHotspot(
      tenantId,
      userId,
      parseDashboardHotspotCreateInput({
        projectId,
        sceneConfigId,
        unitId,
        label: "Sky Suite",
        kind: "unit_detail",
        position: { x: 1, y: 2, z: 3 },
        payload: { panel: "unit" },
      }),
      "req_1",
      client,
    );

    expect(hotspot.id).toBe(hotspotId);
    expect(operations).toEqual(["sceneConfig.findFirst", "unit.findFirst", "sceneHotspot.create", "auditLog.create"]);
  });

  it("soft deletes a tenant-scoped hotspot with a delete audit log", async () => {
    const operations: string[] = [];
    const before = hotspotRecord();
    const after = hotspotRecord({ isActive: false, updatedAt: new Date("2026-06-21T00:10:00.000Z") });
    const tx = {
      sceneHotspot: {
        findFirst: async (args: unknown) => {
          operations.push("sceneHotspot.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: hotspotId, tenantId } }));
          return before;
        },
        update: async (args: unknown) => {
          operations.push("sceneHotspot.update");
          expect(args).toEqual(
            expect.objectContaining({
              where: { id: hotspotId },
              data: { isActive: false },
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
                action: AuditAction.DELETE,
                entityType: "SceneHotspot",
                entityId: hotspotId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const hotspot = await deleteDashboardHotspot(tenantId, userId, hotspotId, "req_1", client);

    expect(hotspot.isActive).toBe(false);
    expect(operations).toEqual(["sceneHotspot.findFirst", "sceneHotspot.update", "auditLog.create"]);
  });
});
