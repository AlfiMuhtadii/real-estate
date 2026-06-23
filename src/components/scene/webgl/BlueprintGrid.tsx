"use client";

import { Grid } from "@react-three/drei";

type BlueprintGridProps = {
  primary: string;
  secondary: string;
};

/**
 * Architectural blueprint floor grid. Single shader-based draw (drei Grid),
 * fades into the dark premium background. Procedural — no textures.
 */
export function BlueprintGrid({ primary, secondary }: BlueprintGridProps) {
  return (
    <Grid
      position={[0, 0, 0]}
      args={[60, 60]}
      cellSize={1.5}
      cellThickness={0.6}
      cellColor={secondary}
      sectionSize={6}
      sectionThickness={1.1}
      sectionColor={primary}
      fadeDistance={48}
      fadeStrength={1.6}
      followCamera={false}
      infiniteGrid
    />
  );
}
