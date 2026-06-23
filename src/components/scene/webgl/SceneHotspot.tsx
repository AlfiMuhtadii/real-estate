"use client";

import { useMemo, useRef } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import type { Mesh } from "three";
import type { RuntimeHotspot } from "@/lib/scene/types";

type SceneHotspotProps = {
  hotspot: RuntimeHotspot;
  active: boolean;
  reducedMotion: boolean;
  onActivate: (hotspot: RuntimeHotspot) => void;
  onHover: (hotspot: RuntimeHotspot | null) => void;
};

const ACTION_HINT: Record<RuntimeHotspot["actionType"], string> = {
  open_gallery: "View gallery",
  open_unit: "Explore residence",
  open_form: "Request private viewing",
  camera_focus: "Focus view",
};

/**
 * A 3D hotspot anchor: an emissive marker (bloom-friendly) plus a drei <Html>
 * button so keyboard/focus accessibility is preserved above the canvas.
 */
export function SceneHotspot({ hotspot, active, reducedMotion, onActivate, onHover }: SceneHotspotProps) {
  const markerRef = useRef<Mesh>(null);
  const seed = useMemo(() => Math.random() * Math.PI * 2, []);

  useFrame((state) => {
    const marker = markerRef.current;
    if (!marker) {
      return;
    }
    if (reducedMotion || !hotspot.glow.pulse) {
      marker.scale.setScalar(1);
      return;
    }
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 2 + seed) * 0.14 * hotspot.glow.intensity;
    marker.scale.setScalar(pulse);
  });

  return (
    <group position={hotspot.position}>
      <mesh ref={markerRef}>
        <sphereGeometry args={[0.14, 16, 16]} />
        <meshBasicMaterial color={hotspot.glow.color} toneMapped={false} />
      </mesh>

      <Html center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <button
          type="button"
          onClick={() => onActivate(hotspot)}
          onPointerEnter={() => onHover(hotspot)}
          onPointerLeave={() => onHover(null)}
          onFocus={() => onHover(hotspot)}
          onBlur={() => onHover(null)}
          aria-label={`${hotspot.label} — ${ACTION_HINT[hotspot.actionType]}`}
          className="flex translate-y-6 items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium tracking-wide text-brand-ivory/90 backdrop-blur-sm transition-transform duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-gold"
          style={{
            pointerEvents: "auto",
            borderColor: hotspot.glow.color,
            backgroundColor: "rgba(10, 14, 20, 0.6)",
            boxShadow: `0 0 ${10 + hotspot.glow.intensity * 14}px ${hotspot.glow.color}${active ? "" : "88"}`,
          }}
        >
          <span
            aria-hidden
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: hotspot.glow.color }}
          />
          {hotspot.label}
        </button>
      </Html>
    </group>
  );
}
