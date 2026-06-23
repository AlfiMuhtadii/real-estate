"use client";

import { useMemo } from "react";
import { Edges } from "@react-three/drei";

type WireframeBuildingProps = {
  primary: string;
  secondary: string;
};

type Tier = {
  size: [number, number, number];
  y: number;
};

// Procedural stacked massing — a wireframe building silhouette. No GLB assets.
const TIERS: Tier[] = [
  { size: [5, 2.4, 5], y: 1.2 },
  { size: [4, 2.2, 4], y: 3.5 },
  { size: [3, 2, 3], y: 5.6 },
  { size: [1.4, 1.4, 1.4], y: 7.3 },
];

/**
 * Wireframe/procedural building mass. Faint translucent faces give it volume;
 * crisp emissive edges carry the Blueprint Neon look (and read well under bloom).
 */
export function WireframeBuilding({ primary, secondary }: WireframeBuildingProps) {
  const tiers = useMemo(() => TIERS, []);

  return (
    <group>
      {tiers.map((tier, index) => (
        <mesh key={index} position={[0, tier.y, 0]}>
          <boxGeometry args={tier.size} />
          <meshBasicMaterial color={primary} transparent opacity={0.04} depthWrite={false} />
          <Edges threshold={15} color={index === 0 ? secondary : primary} />
        </mesh>
      ))}
    </group>
  );
}
