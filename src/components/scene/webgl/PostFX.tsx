"use client";

import { Bloom, EffectComposer } from "@react-three/postprocessing";

type PostFXProps = {
  enabled: boolean;
};

/**
 * Restrained bloom for the neon accents. Disabled on low-end/mobile and under
 * reduced motion (postprocessing is the first thing to drop per the budget).
 */
export function PostFX({ enabled }: PostFXProps) {
  if (!enabled) {
    return null;
  }
  return (
    <EffectComposer>
      <Bloom
        intensity={0.7}
        luminanceThreshold={0.25}
        luminanceSmoothing={0.9}
        radius={0.6}
        mipmapBlur
      />
    </EffectComposer>
  );
}
