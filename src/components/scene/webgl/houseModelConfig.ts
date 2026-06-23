// House model configuration + the procedural-vs-model switch.
//
// Flip `useModelHouse` to choose the building visualization:
//   true  -> GLB neon house (public/house.glb, Draco-compressed, ~4 MB)
//   false -> procedural wireframe massing (WireframeBuilding)
//
// Source asset: public/house.fbx (55 MB, kept for re-export purposes).
// Production asset: public/house.glb (4.2 MB, Draco-compressed).
// Regenerate with: node scripts/convert-house-model.mjs
//   then: npx gltf-pipeline -i public/house.glb -o public/house.glb --draco.compressMeshes
//
// Draco decoder: copied from three/examples/jsm/libs/draco/gltf → public/draco/.
// Loader path set in NeonModelHouse.tsx (self-hosted, no CDN dependency).
//
// If the model comes in rotated/scaled/offset wrong, tune the transform fields
// here (no backend involvement). Auto-fit already centers + scales by bounding
// box; these are manual overrides on top of that.

export const useModelHouse = true;

export type HouseModelConfig = {
  /** GLB model URL (Draco-compressed). Source FBX is public/house.fbx. */
  url: string;
  /** Largest bounding-box dimension is fitted to this many world units. */
  targetSize: number;
  /** Extra manual scale on top of the auto-fit (1 = auto only). */
  scaleMultiplier: number;
  /** Manual rotation (radians) applied before auto-fit, e.g. for Z-up sources. */
  rotation: [number, number, number];
  /** Manual world offset applied after centering. */
  offset: [number, number, number];
  /** EdgesGeometry crease angle in degrees — higher = fewer, cleaner edges. */
  edgeThresholdDeg: number;
  /** Neon edge line opacity. */
  edgeOpacity: number;
  /** Dark architectural surface opacity. */
  surfaceOpacity: number;
  /** Every Nth mesh uses the secondary (gold) accent for restrained variation. */
  accentEvery: number;
};

export const HOUSE_MODEL: HouseModelConfig = {
  url: "/house.glb",
  targetSize: 8,
  scaleMultiplier: 1,
  rotation: [0, 0, 0],
  offset: [0, 0, 0],
  edgeThresholdDeg: 18,
  edgeOpacity: 0.85,
  surfaceOpacity: 0.9,
  accentEvery: 7,
};
