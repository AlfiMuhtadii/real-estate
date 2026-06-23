import { describe, expect, it } from "vitest";
import { toScenePayload } from "@/lib/db/scenes";

describe("scene payload service", () => {
  it("builds the WebGL scene payload shape from scene config", () => {
    const payload = toScenePayload({
      id: "scene_1",
      projectId: "project_1",
      name: "Blueprint Neon MVP",
      style: "blueprint_neon",
      status: "DRAFT",
      currentVersion: 2,
      updatedAt: new Date("2026-06-20T00:00:00.000Z"),
      config: {
        scene: {
          camera: { defaultPath: "arrival" },
          performanceBudget: { targetFps: 60 },
        },
        objects: [{ id: "object_1" }],
      },
      hotspots: [
        {
          id: "hotspot_1",
          roomId: null,
          unitId: "unit_1",
          galleryId: null,
          label: "Grand Living",
          kind: "room_gallery",
          position: { x: 1, y: 2, z: 3 },
          payload: null,
          sortOrder: 1,
        },
      ],
      cameraPaths: [
        {
          id: "path_1",
          key: "arrival",
          name: "Arrival",
          path: [],
          durationMs: 3000,
          isDefault: true,
        },
      ],
    });

    expect(payload.scene).toMatchObject({
      id: "scene_1",
      projectId: "project_1",
      style: "blueprint_neon",
      camera: { defaultPath: "arrival" },
      performanceBudget: { targetFps: 60 },
    });
    expect(payload.objects).toEqual([{ id: "object_1" }]);
    expect(payload.hotspots).toHaveLength(1);
    expect(payload.cameraPaths).toHaveLength(1);
  });
});
