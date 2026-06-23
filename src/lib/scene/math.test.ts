import { describe, expect, it } from "vitest";
import { lookAt, multiply, normalize, perspective, projectPoint } from "@/lib/scene/math";

describe("normalize", () => {
  it("returns a unit-length vector", () => {
    const n = normalize([0, 3, 4]);
    expect(Math.hypot(n[0], n[1], n[2])).toBeCloseTo(1, 5);
  });

  it("is safe for the zero vector", () => {
    expect(normalize([0, 0, 0])).toEqual([0, 0, 0]);
  });
});

describe("projectPoint", () => {
  it("projects the camera target near the screen center", () => {
    const proj = perspective((50 * Math.PI) / 180, 1, 0.1, 100);
    const view = lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
    const viewProj = multiply(proj, view);
    const result = projectPoint([0, 0, 0], viewProj, 800, 600);

    expect(result.visible).toBe(true);
    expect(result.x).toBeCloseTo(400, 0);
    expect(result.y).toBeCloseTo(300, 0);
  });

  it("marks points behind the camera as not visible", () => {
    const proj = perspective((50 * Math.PI) / 180, 1, 0.1, 100);
    const view = lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
    const viewProj = multiply(proj, view);
    const result = projectPoint([0, 0, 20], viewProj, 800, 600);

    expect(result.visible).toBe(false);
  });
});
