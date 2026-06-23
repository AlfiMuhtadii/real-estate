import type {
  CameraPathDto,
  HotspotDto,
  SceneDto,
  ScenePayloadDto,
} from "@/lib/api/client/types";
import type { Vec3 } from "@/lib/scene/math";
import type {
  CameraBeat,
  GlowConfig,
  HotspotActionType,
  PerformanceBudget,
  RuntimeCameraPath,
  RuntimeHotspot,
  SceneAccent,
  SceneRuntimeConfig,
  SceneStyle,
} from "@/lib/scene/types";

// =============================================================================
// Scene adapter
//
// This is the ONLY place that knows about the raw backend payload shape. The
// renderer, store, and overlays all consume the normalized `SceneRuntimeConfig`.
// If the backend payload changes, adjust this file (and its tests) only.
//
// Known payload mismatch (documented in WEBGL_SCENE_ARCHITECTURE.md):
//   - The architecture doc describes hotspots with `actionType` / `actionPayload`
//     / `glowConfig`, but the live API returns `kind` / `payload` and no glow.
//   - This adapter maps `kind` + `payload.panel` -> `actionType` and synthesizes
//     glow defaults from the scene style accent. No backend change required.
// =============================================================================

const KNOWN_STYLES: readonly SceneStyle[] = [
  "blueprint_neon",
  "classic_gold",
  "resort_calm",
  "minimal_premium",
];

const ACCENT_BY_STYLE: Record<SceneStyle, SceneAccent> = {
  blueprint_neon: { primary: "#5fe3ff", secondary: "#c8a85a" },
  classic_gold: { primary: "#c8a85a", secondary: "#f7f3ea" },
  resort_calm: { primary: "#2b8c8c", secondary: "#f7f3ea" },
  minimal_premium: { primary: "#f7f3ea", secondary: "#c8a85a" },
};

// Defaults mirror .context/WEBGL_PERFORMANCE_BUDGET.md.
const DEFAULT_PERFORMANCE_BUDGET: PerformanceBudget = {
  targetFps: 60,
  maxDrawCalls: 120,
  maxTextureSize: 2048,
  maxTriangles: 150000,
  enableDprCap: true,
  maxDprMobile: 1.5,
  maxDprDesktop: 2,
};

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function toStyle(value: string): SceneStyle {
  return (KNOWN_STYLES as readonly string[]).includes(value)
    ? (value as SceneStyle)
    : "blueprint_neon";
}

/** Accepts `{ x, y, z }` objects or `[x, y, z]` arrays. */
export function toVec3(value: unknown, fallback: Vec3 = [0, 0, 0]): Vec3 {
  if (Array.isArray(value)) {
    return [
      toFiniteNumber(value[0], fallback[0]),
      toFiniteNumber(value[1], fallback[1]),
      toFiniteNumber(value[2], fallback[2]),
    ];
  }
  if (isObject(value)) {
    return [
      toFiniteNumber(value.x, fallback[0]),
      toFiniteNumber(value.y, fallback[1]),
      toFiniteNumber(value.z, fallback[2]),
    ];
  }
  return fallback;
}

function resolveActionType(kind: string, payload: Record<string, unknown>): HotspotActionType {
  const panel = typeof payload.panel === "string" ? payload.panel : null;

  switch (panel) {
    case "gallery":
      return "open_gallery";
    case "unit":
      return "open_unit";
    case "form":
      return "open_form";
    case "view":
      return "camera_focus";
    default:
      break;
  }

  switch (kind) {
    case "room_gallery":
      return "open_gallery";
    case "unit_focus":
      return "open_unit";
    case "lead_form":
      return "open_form";
    case "view_focus":
      return "camera_focus";
    default:
      return "camera_focus";
  }
}

function resolveGlow(payload: Record<string, unknown>, accent: SceneAccent): GlowConfig {
  const raw = isObject(payload.glow) ? payload.glow : {};
  return {
    color: typeof raw.color === "string" ? raw.color : accent.primary,
    intensity: toFiniteNumber(raw.intensity, 1),
    pulse: typeof raw.pulse === "boolean" ? raw.pulse : true,
  };
}

export function adaptHotspot(dto: HotspotDto, accent: SceneAccent): RuntimeHotspot {
  const payload = isObject(dto.payload) ? dto.payload : {};
  return {
    id: dto.id,
    label: dto.label,
    position: toVec3(dto.position),
    actionType: resolveActionType(dto.kind, payload),
    actionPayload: payload,
    roomId: dto.roomId,
    unitId: dto.unitId,
    galleryId: dto.galleryId,
    glow: resolveGlow(payload, accent),
  };
}

function adaptCameraBeats(path: unknown): CameraBeat[] {
  if (!Array.isArray(path)) {
    return [];
  }
  return path.map((entry) => {
    const point = isObject(entry) ? entry : {};
    return {
      position: toVec3(point.position, [0, 2, 8]),
      target: toVec3(point.target, [0, 1, 0]),
    };
  });
}

export function adaptCameraPath(dto: CameraPathDto): RuntimeCameraPath {
  return {
    id: dto.id,
    key: dto.key,
    name: dto.name,
    beats: adaptCameraBeats(dto.path),
    durationMs: toFiniteNumber(dto.durationMs, 4200),
    isDefault: Boolean(dto.isDefault),
  };
}

function adaptPerformanceBudget(scene: SceneDto): PerformanceBudget {
  const raw = isObject(scene.performanceBudget) ? scene.performanceBudget : {};
  return {
    targetFps: toFiniteNumber(raw.targetFps, DEFAULT_PERFORMANCE_BUDGET.targetFps),
    maxDrawCalls: toFiniteNumber(raw.maxDrawCalls, DEFAULT_PERFORMANCE_BUDGET.maxDrawCalls),
    maxTextureSize: toFiniteNumber(raw.maxTextureSize, DEFAULT_PERFORMANCE_BUDGET.maxTextureSize),
    maxTriangles: toFiniteNumber(raw.maxTriangles, DEFAULT_PERFORMANCE_BUDGET.maxTriangles),
    enableDprCap:
      typeof raw.enableDprCap === "boolean"
        ? raw.enableDprCap
        : DEFAULT_PERFORMANCE_BUDGET.enableDprCap,
    maxDprMobile: toFiniteNumber(raw.maxDprMobile, DEFAULT_PERFORMANCE_BUDGET.maxDprMobile),
    maxDprDesktop: toFiniteNumber(raw.maxDprDesktop, DEFAULT_PERFORMANCE_BUDGET.maxDprDesktop),
  };
}

function resolveAccent(scene: SceneDto, style: SceneStyle): SceneAccent {
  const base = ACCENT_BY_STYLE[style];
  if (!isObject(scene.accent)) {
    return base;
  }
  return {
    primary: typeof scene.accent.primary === "string" ? scene.accent.primary : base.primary,
    secondary:
      typeof scene.accent.secondary === "string" ? scene.accent.secondary : base.secondary,
  };
}

function pickDefaultPath(paths: RuntimeCameraPath[]): RuntimeCameraPath | null {
  return paths.find((path) => path.isDefault) ?? paths[0] ?? null;
}

/**
 * Convert the raw public scene payload into the normalized runtime config.
 * Pure and side-effect free so it can be unit tested and reused server-side.
 */
export function adaptScenePayload(payload: ScenePayloadDto): SceneRuntimeConfig {
  const style = toStyle(payload.scene.style);
  const accent = resolveAccent(payload.scene, style);
  const cameraPaths = payload.cameraPaths.map(adaptCameraPath);

  return {
    id: payload.scene.id,
    projectId: payload.scene.projectId,
    name: payload.scene.name,
    style,
    version: toFiniteNumber(payload.scene.currentVersion, 1),
    accent,
    hotspots: payload.hotspots.map((hotspot) => adaptHotspot(hotspot, accent)),
    cameraPaths,
    defaultCameraPath: pickDefaultPath(cameraPaths),
    performanceBudget: adaptPerformanceBudget(payload.scene),
  };
}
