import type { Vec3 } from "@/lib/scene/math";
import type { SceneRuntimeConfig } from "@/lib/scene/types";

// Pure camera-framing helpers derived from the normalized SceneRuntimeConfig.
// Kept dependency-free (no three.js) so framing math stays testable and shared
// between the Canvas initial camera and the CameraRig.

const DEFAULT_EYE: Vec3 = [6, 4.5, 9];
const DEFAULT_TARGET: Vec3 = [0, 1.6, 0];

export type Framing = {
  /** First camera beat — cinematic intro start. */
  introEye: Vec3;
  introTarget: Vec3;
  /** Last camera beat — resting framing the camera settles on. */
  restEye: Vec3;
  restTarget: Vec3;
};

export function getFraming(scene: SceneRuntimeConfig): Framing {
  const beats = scene.defaultCameraPath?.beats ?? [];
  const first = beats[0];
  const last = beats.length > 0 ? beats[beats.length - 1] : undefined;
  return {
    introEye: first?.position ?? DEFAULT_EYE,
    introTarget: first?.target ?? DEFAULT_TARGET,
    restEye: last?.position ?? DEFAULT_EYE,
    restTarget: last?.target ?? DEFAULT_TARGET,
  };
}

/**
 * Camera framing when focusing a hotspot: pull the camera toward the hotspot
 * along the current resting sightline and look directly at it.
 */
export function getFocus(scene: SceneRuntimeConfig, hotspotPosition: Vec3): {
  eye: Vec3;
  target: Vec3;
} {
  const { restEye } = getFraming(scene);
  const dir: Vec3 = [
    restEye[0] - hotspotPosition[0],
    restEye[1] - hotspotPosition[1],
    restEye[2] - hotspotPosition[2],
  ];
  const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const distance = 4.2;
  return {
    eye: [
      hotspotPosition[0] + (dir[0] / len) * distance,
      hotspotPosition[1] + (dir[1] / len) * distance + 1.4,
      hotspotPosition[2] + (dir[2] / len) * distance,
    ],
    target: hotspotPosition,
  };
}
