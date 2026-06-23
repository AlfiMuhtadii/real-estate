"use client";

import { Canvas } from "@react-three/fiber";
import { getFraming } from "@/components/scene/webgl/cameraFraming";
import { SceneContents } from "@/components/scene/webgl/SceneContents";
import { resolveDpr } from "@/lib/scene/capabilities";
import type { DeviceClass } from "@/lib/scene/capabilities";
import type { RuntimeHotspot, SceneRuntimeConfig } from "@/lib/scene/types";

export type ShowroomCanvasProps = {
  scene: SceneRuntimeConfig;
  reducedMotion: boolean;
  deviceClass: DeviceClass;
  activeHotspotId: string | null;
  focusHotspotId: string | null;
  onActivate: (hotspot: RuntimeHotspot) => void;
  onHover: (hotspot: RuntimeHotspot | null) => void;
  onWebglError: () => void;
};

/**
 * The real React Three Fiber canvas. Loaded client-only (via next/dynamic in
 * SceneStage) so the WebGL bundle never runs during SSR. DPR is capped from the
 * scene performance budget; reduced motion switches the loop to on-demand.
 */
export default function ShowroomCanvas({
  scene,
  reducedMotion,
  deviceClass,
  activeHotspotId,
  focusHotspotId,
  onActivate,
  onHover,
  onWebglError,
}: ShowroomCanvasProps) {
  const dpr = resolveDpr(scene.performanceBudget, deviceClass);
  const framing = getFraming(scene);
  const initialEye = reducedMotion ? framing.restEye : framing.introEye;

  return (
    <Canvas
      dpr={dpr}
      frameloop={reducedMotion ? "demand" : "always"}
      camera={{ position: [initialEye[0], initialEye[1], initialEye[2]], fov: 50, near: 0.1, far: 200 }}
      gl={{
        antialias: deviceClass === "high",
        powerPreference: "high-performance",
        alpha: false,
        failIfMajorPerformanceCaveat: false,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", onWebglError, { once: true });
      }}
      style={{ position: "absolute", inset: 0 }}
    >
      <SceneContents
        scene={scene}
        reducedMotion={reducedMotion}
        deviceClass={deviceClass}
        activeHotspotId={activeHotspotId}
        focusHotspotId={focusHotspotId}
        onActivate={onActivate}
        onHover={onHover}
      />
    </Canvas>
  );
}
