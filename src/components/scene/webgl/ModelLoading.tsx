"use client";

import { Html } from "@react-three/drei";
import { WireframeBuilding } from "@/components/scene/webgl/WireframeBuilding";

type ModelLoadingProps = {
  primary: string;
  secondary: string;
};

/**
 * Suspense fallback while the GLB decompresses. Shows the procedural massing (so
 * the scene is never empty) plus an animated caption signalling active loading.
 */
export function ModelLoading({ primary, secondary }: ModelLoadingProps) {
  return (
    <group>
      <WireframeBuilding primary={primary} secondary={secondary} />
      <Html center position={[0, 4, 0]} style={{ pointerEvents: "none" }}>
        <span className="motion-safe:animate-pulse whitespace-nowrap rounded-full border border-brand-ivory/20 bg-black/40 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.2em] text-brand-ivory/70 backdrop-blur-sm">
          Materializing residence…
        </span>
      </Html>
    </group>
  );
}
