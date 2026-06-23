"use client";

import { Suspense } from "react";
import { BlueprintGrid } from "@/components/scene/webgl/BlueprintGrid";
import { CameraRig } from "@/components/scene/webgl/CameraRig";
import { HOUSE_MODEL, useModelHouse } from "@/components/scene/webgl/houseModelConfig";
import { ModelErrorBoundary } from "@/components/scene/webgl/ModelErrorBoundary";
import { ModelLoading } from "@/components/scene/webgl/ModelLoading";
import { NeonModelHouse } from "@/components/scene/webgl/NeonModelHouse";
import { PostFX } from "@/components/scene/webgl/PostFX";
import { SceneHotspot } from "@/components/scene/webgl/SceneHotspot";
import { WireframeBuilding } from "@/components/scene/webgl/WireframeBuilding";
import type { DeviceClass } from "@/lib/scene/capabilities";
import type { RuntimeHotspot, SceneRuntimeConfig } from "@/lib/scene/types";

type SceneContentsProps = {
  scene: SceneRuntimeConfig;
  reducedMotion: boolean;
  deviceClass: DeviceClass;
  activeHotspotId: string | null;
  focusHotspotId: string | null;
  onActivate: (hotspot: RuntimeHotspot) => void;
  onHover: (hotspot: RuntimeHotspot | null) => void;
};

/**
 * Assembles the Blueprint Neon scene graph inside the R3F Canvas. Consumes only
 * the normalized SceneRuntimeConfig produced by the adapter (contract boundary).
 */
export function SceneContents({
  scene,
  reducedMotion,
  deviceClass,
  activeHotspotId,
  focusHotspotId,
  onActivate,
  onHover,
}: SceneContentsProps) {
  const bloomEnabled = deviceClass === "high" && !reducedMotion;
  const primary = scene.accent.primary;
  const secondary = scene.accent.secondary;

  return (
    <>
      <color attach="background" args={["#0a0e14"]} />
      <fog attach="fog" args={["#0a0e14", 16, 62]} />
      <ambientLight intensity={0.4} />

      <BlueprintGrid primary={primary} secondary={secondary} />

      {useModelHouse ? (
        <ModelErrorBoundary fallback={<WireframeBuilding primary={primary} secondary={secondary} />}>
          <Suspense fallback={<ModelLoading primary={primary} secondary={secondary} />}>
            <NeonModelHouse primary={primary} secondary={secondary} url={HOUSE_MODEL.url} />
          </Suspense>
        </ModelErrorBoundary>
      ) : (
        <WireframeBuilding primary={primary} secondary={secondary} />
      )}

      {scene.hotspots.map((hotspot) => (
        <SceneHotspot
          key={hotspot.id}
          hotspot={hotspot}
          active={hotspot.id === activeHotspotId}
          reducedMotion={reducedMotion}
          onActivate={onActivate}
          onHover={onHover}
        />
      ))}

      <CameraRig scene={scene} reducedMotion={reducedMotion} focusHotspotId={focusHotspotId} />
      <PostFX enabled={bloomEnabled} />
    </>
  );
}
