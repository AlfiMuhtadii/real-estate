import type { PerformanceBudget } from "@/lib/scene/types";

// Runtime capability + quality detection. All functions are SSR-safe (they
// guard `window`/`document`) and return conservative defaults on the server.

export type DeviceClass = "low" | "high";

export type SceneCapabilities = {
  webglAvailable: boolean;
  reducedMotion: boolean;
  deviceClass: DeviceClass;
};

let cachedWebgl: boolean | null = null;

/** Feature-detect WebGL once. Used to decide between the canvas and the static fallback. */
export function detectWebGL(): boolean {
  if (cachedWebgl !== null) {
    return cachedWebgl;
  }
  if (typeof document === "undefined") {
    return false;
  }

  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    cachedWebgl = Boolean(context);
  } catch {
    cachedWebgl = false;
  }

  return cachedWebgl;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function detectDeviceClass(): DeviceClass {
  if (typeof navigator === "undefined") {
    return "high";
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : 8;
  const memory = typeof nav.deviceMemory === "number" ? nav.deviceMemory : 8;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent ?? "");

  if (isMobile || cores <= 4 || memory <= 4) {
    return "low";
  }
  return "high";
}

export function detectCapabilities(): SceneCapabilities {
  return {
    webglAvailable: detectWebGL(),
    reducedMotion: prefersReducedMotion(),
    deviceClass: detectDeviceClass(),
  };
}

/**
 * Resolve an effective device-pixel-ratio under the performance budget.
 * Caps DPR per device class and never exceeds the real device ratio.
 */
export function resolveDpr(budget: PerformanceBudget, deviceClass: DeviceClass): number {
  const devicePixelRatio =
    typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;

  if (!budget.enableDprCap) {
    return devicePixelRatio;
  }

  const cap = deviceClass === "low" ? budget.maxDprMobile : budget.maxDprDesktop;
  return Math.min(devicePixelRatio, cap);
}
