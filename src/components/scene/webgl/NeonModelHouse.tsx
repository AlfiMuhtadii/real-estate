"use client";

import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  Box3,
  Color,
  EdgesGeometry,
  type Group,
  LineBasicMaterial,
  LineSegments,
  type Mesh,
  MeshBasicMaterial,
  Vector3,
} from "three";
import { HOUSE_MODEL } from "@/components/scene/webgl/houseModelConfig";

// Self-hosted Draco decoder copied from three/examples/jsm/libs/draco/gltf.
// Must be set once before any useGLTF call; module-level is the right place.
useGLTF.setDecoderPath("/draco/");

type NeonModelHouseProps = {
  /** Edge accent (primary, e.g. cyan). */
  primary: string;
  /** Secondary accent (e.g. gold) used sparingly for restraint. */
  secondary: string;
  url?: string;
};

type Disposable = { dispose: () => void };

type ProcessedModel = {
  root: Group;
  disposables: Disposable[];
  scale: number;
  position: [number, number, number];
};

const DARK_SURFACE = "#0a0e14";

/**
 * Convert a loaded GLTF scene into a Blueprint Neon wireframe:
 *  - clone so the cached/shared scene is never mutated,
 *  - replace every mesh material with a dark architectural surface,
 *  - add memoized EdgesGeometry LineSegments for the neon lines,
 *  - auto-fit by bounding box (center on origin, rest on the grid, scale).
 *
 * Pure aside from cloning; runs once inside useMemo (never per frame).
 */
function buildNeonModel(source: Group, primary: string, secondary: string): ProcessedModel {
  const root = source.clone(true);
  root.rotation.set(HOUSE_MODEL.rotation[0], HOUSE_MODEL.rotation[1], HOUSE_MODEL.rotation[2]);
  root.updateMatrixWorld(true);

  const disposables: Disposable[] = [];
  const edgeColor = new Color(primary);
  const accentColor = new Color(secondary);

  let meshIndex = 0;
  root.traverse((child) => {
    const maybeLight = child as { isLight?: boolean; visible: boolean };
    if (maybeLight.isLight) {
      maybeLight.visible = false;
      return;
    }

    const mesh = child as Mesh;
    if (!mesh.isMesh || !mesh.geometry) {
      return;
    }

    const surface = new MeshBasicMaterial({
      color: new Color(DARK_SURFACE),
      transparent: true,
      opacity: HOUSE_MODEL.surfaceOpacity,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    mesh.material = surface;
    disposables.push(surface);

    const edges = new EdgesGeometry(mesh.geometry, HOUSE_MODEL.edgeThresholdDeg);
    const lineMaterial = new LineBasicMaterial({
      color: meshIndex % HOUSE_MODEL.accentEvery === 0 ? accentColor : edgeColor,
      transparent: true,
      opacity: HOUSE_MODEL.edgeOpacity,
      toneMapped: false,
    });
    const segments = new LineSegments(edges, lineMaterial);
    segments.renderOrder = 2;
    mesh.add(segments);
    disposables.push(edges, lineMaterial);

    meshIndex += 1;
  });

  const box = new Box3().setFromObject(root);
  const size = new Vector3();
  const center = new Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = (HOUSE_MODEL.targetSize / maxDim) * HOUSE_MODEL.scaleMultiplier;

  const position: [number, number, number] = [
    -center.x * scale + HOUSE_MODEL.offset[0],
    -box.min.y * scale + HOUSE_MODEL.offset[1],
    -center.z * scale + HOUSE_MODEL.offset[2],
  ];

  return { root, disposables, scale, position };
}

/**
 * GLB neon house. Loaded client-side inside the R3F Canvas via useGLTF
 * (Suspense-driven, Draco-decompressed). Suspends while loading and throws on
 * failure — the caller provides the loading + procedural-fallback boundaries.
 */
export function NeonModelHouse({ primary, secondary, url = HOUSE_MODEL.url }: NeonModelHouseProps) {
  const gltf = useGLTF(url);

  const model = useMemo(
    () => buildNeonModel(gltf.scene, primary, secondary),
    [gltf, primary, secondary],
  );

  // Dispose only what we created (edges + materials). The cached GLTF scene
  // and its geometries are owned by the useGLTF cache; do not dispose them.
  useEffect(() => {
    return () => {
      for (const disposable of model.disposables) {
        disposable.dispose();
      }
    };
  }, [model]);

  return (
    <group position={model.position} scale={model.scale}>
      <primitive object={model.root} />
    </group>
  );
}
