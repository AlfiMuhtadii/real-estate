import type { Vec3 } from "@/lib/scene/math";

// Runtime scene model consumed by the WebGL renderer and overlay UI.
// This shape is produced exclusively by the scene adapter so that backend
// payload changes stay isolated to `src/lib/scene/adapter.ts`.

export type SceneStyle =
  | "blueprint_neon"
  | "classic_gold"
  | "resort_calm"
  | "minimal_premium";

export type HotspotActionType =
  | "open_gallery"
  | "open_unit"
  | "open_form"
  | "camera_focus";

export type GlowConfig = {
  color: string;
  intensity: number;
  pulse: boolean;
};

export type RuntimeHotspot = {
  id: string;
  label: string;
  position: Vec3;
  actionType: HotspotActionType;
  actionPayload: Record<string, unknown>;
  roomId: string | null;
  unitId: string | null;
  galleryId: string | null;
  glow: GlowConfig;
};

export type CameraBeat = {
  position: Vec3;
  target: Vec3;
};

export type RuntimeCameraPath = {
  id: string;
  key: string;
  name: string;
  beats: CameraBeat[];
  durationMs: number;
  isDefault: boolean;
};

export type PerformanceBudget = {
  targetFps: number;
  maxDrawCalls: number;
  maxTextureSize: number;
  maxTriangles: number;
  enableDprCap: boolean;
  maxDprMobile: number;
  maxDprDesktop: number;
};

export type SceneAccent = {
  primary: string;
  secondary: string;
};

export type SceneRuntimeConfig = {
  id: string;
  projectId: string;
  name: string;
  style: SceneStyle;
  version: number;
  accent: SceneAccent;
  hotspots: RuntimeHotspot[];
  cameraPaths: RuntimeCameraPath[];
  defaultCameraPath: RuntimeCameraPath | null;
  performanceBudget: PerformanceBudget;
};
