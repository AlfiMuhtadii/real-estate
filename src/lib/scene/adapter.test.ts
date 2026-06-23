import { describe, expect, it } from "vitest";
import type { ScenePayloadDto } from "@/lib/api/client/types";
import { adaptScenePayload, toVec3 } from "@/lib/scene/adapter";

function basePayload(overrides: Partial<ScenePayloadDto> = {}): ScenePayloadDto {
  return {
    scene: {
      id: "scene-1",
      projectId: "project-1",
      name: "Blueprint Neon MVP",
      style: "blueprint_neon",
      status: "DRAFT",
      currentVersion: 2,
      updatedAt: "2026-06-20T00:00:00.000Z",
    },
    objects: [],
    hotspots: [],
    cameraPaths: [],
    ...overrides,
  };
}

describe("toVec3", () => {
  it("accepts object form", () => {
    expect(toVec3({ x: 1, y: 2, z: 3 })).toEqual([1, 2, 3]);
  });

  it("accepts array form", () => {
    expect(toVec3([4, 5, 6])).toEqual([4, 5, 6]);
  });

  it("falls back on invalid values", () => {
    expect(toVec3(null, [9, 9, 9])).toEqual([9, 9, 9]);
    expect(toVec3({ x: "bad" }, [0, 1, 0])).toEqual([0, 1, 0]);
  });
});

describe("adaptScenePayload", () => {
  it("normalizes the scene core", () => {
    const runtime = adaptScenePayload(basePayload());
    expect(runtime.id).toBe("scene-1");
    expect(runtime.style).toBe("blueprint_neon");
    expect(runtime.version).toBe(2);
    expect(runtime.performanceBudget.maxDrawCalls).toBe(120);
  });

  it("falls back to blueprint_neon for unknown styles", () => {
    const runtime = adaptScenePayload(
      basePayload({
        scene: { ...basePayload().scene, style: "something_else" },
      }),
    );
    expect(runtime.style).toBe("blueprint_neon");
  });

  it("maps hotspot kind + payload.panel to action types", () => {
    const runtime = adaptScenePayload(
      basePayload({
        hotspots: [
          {
            id: "h1",
            roomId: "r1",
            unitId: "u1",
            galleryId: "g1",
            label: "Grand Living",
            kind: "room_gallery",
            position: { x: 1, y: 2, z: 3 },
            payload: { panel: "gallery" },
            sortOrder: 1,
          },
          {
            id: "h2",
            roomId: null,
            unitId: "u2",
            galleryId: null,
            label: "Primary Suite",
            kind: "unit_focus",
            position: [0, 1, 0],
            payload: null,
            sortOrder: 2,
          },
          {
            id: "h3",
            roomId: null,
            unitId: null,
            galleryId: null,
            label: "Sky Balcony",
            kind: "view_focus",
            position: { x: 0, y: 0, z: 0 },
            payload: { panel: "view" },
            sortOrder: 3,
          },
        ],
      }),
    );

    expect(runtime.hotspots[0]?.actionType).toBe("open_gallery");
    expect(runtime.hotspots[0]?.position).toEqual([1, 2, 3]);
    expect(runtime.hotspots[1]?.actionType).toBe("open_unit");
    expect(runtime.hotspots[2]?.actionType).toBe("camera_focus");
  });

  it("synthesizes glow defaults from the style accent", () => {
    const runtime = adaptScenePayload(
      basePayload({
        hotspots: [
          {
            id: "h1",
            roomId: null,
            unitId: null,
            galleryId: null,
            label: "Spot",
            kind: "room_gallery",
            position: { x: 0, y: 0, z: 0 },
            payload: {},
            sortOrder: 1,
          },
        ],
      }),
    );
    const glow = runtime.hotspots[0]?.glow;
    expect(glow?.color).toBe("#5fe3ff");
    expect(glow?.pulse).toBe(true);
  });

  it("normalizes camera paths and picks the default", () => {
    const runtime = adaptScenePayload(
      basePayload({
        cameraPaths: [
          {
            id: "c1",
            key: "arrival-to-suite",
            name: "Arrival to Suite",
            path: [
              { position: [0, 2.2, 8], target: [0, 1.2, 0] },
              { position: [3, 2.6, 3], target: [0, 1.4, -2] },
            ],
            durationMs: 4200,
            isDefault: true,
          },
        ],
      }),
    );

    expect(runtime.cameraPaths).toHaveLength(1);
    expect(runtime.defaultCameraPath?.key).toBe("arrival-to-suite");
    expect(runtime.defaultCameraPath?.beats[0]?.position).toEqual([0, 2.2, 8]);
  });
});
