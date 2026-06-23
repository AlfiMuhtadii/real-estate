#!/usr/bin/env node
/**
 * BACKLOG-ASSET-011 / BACKLOG-ASSET-013
 *
 * Converts public/house.fbx → public/house.glb.
 *
 * Requirements: Node.js 22+ (native Blob; no extra packages).
 *   Uses Three.js FBXLoader.parse() + GLTFExporter.parseAsync()
 *   from the already-installed `three` package.
 *
 * Material strategy:
 *   All raw FBX materials and embedded textures are stripped before export.
 *   Every mesh gets a single dark MeshBasicMaterial. The neon edges are added
 *   at runtime by buildNeonModel; the GLB stores only geometry.
 *
 * Usage:
 *   node scripts/convert-house-model.mjs
 *
 * After running, apply Draco compression with:
 *   npx gltf-pipeline -i public/house.glb -o public/house.glb --draco.compressMeshes
 */

// ---------------------------------------------------------------------------
// Minimal browser-API stubs required by Three.js in a Node.js environment
// ---------------------------------------------------------------------------

// Three.js's ImageLoader calls document.createElementNS synchronously to
// create <img> elements when FBXLoader encounters texture references.
// We return a stub that fires 'load' immediately (texture is discarded anyway).
if (typeof globalThis.document === "undefined") {
  globalThis.document = {
    createElementNS: (_ns, name) => {
      if (name !== "img") return { style: {} };
      const listeners = { load: [], error: [] };
      const el = {
        addEventListener(event, fn) {
          const list = listeners[event];
          if (list) list.push(fn);
        },
        removeEventListener(event, fn) {
          const list = listeners[event];
          if (list) listeners[event] = list.filter((f) => f !== fn);
        },
        naturalWidth: 1,
        naturalHeight: 1,
        complete: true,
        crossOrigin: "",
        set src(_val) {
          // Fire load asynchronously (mirrors real image behaviour)
          setImmediate(() => {
            for (const fn of listeners.load ?? []) fn(el);
          });
        },
      };
      return el;
    },
  };
}

if (typeof globalThis.window === "undefined") {
  globalThis.window = globalThis;
}

// GLTFExporter uses FileReader to convert Blob→ArrayBuffer during GLB assembly.
// Node.js 18+ has a native Blob with .arrayBuffer(); FileReader is browser-only.
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    constructor() {
      this.result = null;
      this.onload = null;
      this.onloadend = null;
      this.onerror = null;
    }
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (this.onload) this.onload({ target: this });
          if (this.onloadend) this.onloadend({ target: this });
        })
        .catch((err) => {
          if (this.onerror) this.onerror(err);
          if (this.onloadend) this.onloadend({ target: this });
        });
    }
  };
}

// ---------------------------------------------------------------------------
// Imports (must come after stubs so the module-level code can use the globals)
// ---------------------------------------------------------------------------

import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { LoadingManager, MeshBasicMaterial, Color } from "three";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

// Redirect all embedded texture requests to a 1×1 transparent PNG stub.
const STUB_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const manager = new LoadingManager();
manager.setURLModifier((url) => {
  if (url.startsWith("data:") || url.toLowerCase().endsWith(".fbx")) return url;
  return STUB_PNG;
});

// ---------------------------------------------------------------------------
// 1. Parse FBX from disk (synchronous — no network fetch required)
// ---------------------------------------------------------------------------

const fbxPath = resolve(ROOT, "public/house.fbx");
console.log(`Reading  ${fbxPath}`);
const fbxBuffer = readFileSync(fbxPath);
console.log(`         ${(fbxBuffer.length / 1024 / 1024).toFixed(1)} MB`);

const loader = new FBXLoader(manager);
const scene = loader.parse(fbxBuffer.buffer, "/");
console.log(`Parsed   FBX — ${scene.children.length} root children`);

// ---------------------------------------------------------------------------
// 2. Strip materials, textures, and baked lights
// ---------------------------------------------------------------------------

const DARK = new Color("#0a0e14");
let meshCount = 0;
let lightCount = 0;

scene.traverse((child) => {
  if (child.isLight) {
    child.visible = false;
    lightCount += 1;
    return;
  }
  if (child.isMesh && child.geometry) {
    child.material = new MeshBasicMaterial({ color: DARK });
    // Drop UV2 (lightmap channel) — not needed for neon edge rendering
    child.geometry.deleteAttribute("uv2");
    meshCount += 1;
  }
});

console.log(`Stripped ${meshCount} mesh materials, hidden ${lightCount} lights`);

// ---------------------------------------------------------------------------
// 3. Export to binary GLTF (self-contained, no external texture files)
// ---------------------------------------------------------------------------

const exporter = new GLTFExporter();
console.log("Exporting to GLB…");

const glb = await exporter.parseAsync(scene, {
  binary: true,
  includeCustomExtensions: false,
  forceIndices: true,
});

const outPath = resolve(ROOT, "public/house.glb");
const outBuf = Buffer.from(glb);
writeFileSync(outPath, outBuf);

const sizeMB = (outBuf.length / 1024 / 1024).toFixed(2);
console.log(`Written  ${outPath}`);
console.log(`         ${sizeMB} MB`);
console.log("");

if (outBuf.length > 5 * 1024 * 1024) {
  console.log("GLB exceeds 5 MB target. Run:");
  console.log(
    "  npx gltf-pipeline -i public/house.glb -o public/house.glb --draco.compressMeshes",
  );
} else {
  console.log("GLB is within the 5 MB target.");
}
