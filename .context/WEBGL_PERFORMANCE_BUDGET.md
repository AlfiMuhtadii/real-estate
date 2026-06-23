# WEBGL_PERFORMANCE_BUDGET.md

## Goal

Luxury experience must feel smooth. A beautiful scene that lags is not luxury.

## Default Budget

```json
{
  "targetFpsMobile": 60,
  "targetFpsDesktop": 60,
  "maxDrawCalls": 120,
  "maxTextureSize": 2048,
  "maxTextureMemoryMB": 128,
  "maxTriangles": 150000,
  "enableDprCap": true,
  "maxDprMobile": 1.5,
  "maxDprDesktop": 2
}
```

## Required Runtime Modes

```txt
high-end WebGL
low-end WebGL
reduced motion
static gallery fallback
no-WebGL fallback
```

## Track These Metrics

```txt
scene_load_time
fps_estimate
device_class
dpr
fallback_triggered
texture_memory_estimate
hotspot_click_latency
gallery_open_latency
```

## Optimization Rules

```txt
Use instancing where useful.
Limit postprocessing on mobile.
Cap DPR.
Lazy-load galleries.
Compress images to WebP/AVIF.
Prefer procedural line/plane/box geometry.
Avoid huge unoptimized GLB.
Dispose geometries/materials/textures on unmount.
```

## Fail-Safe Rule

If WebGL fails:

```txt
Show premium static gallery experience.
Never show broken canvas as final UI.
```

## Implemented Guards (TASK-CLAUDE-0201, renderer upgraded in TASK-CLAUDE-0202)

```txt
DPR cap        resolveDpr() in src/lib/scene/capabilities.ts applies
               maxDprMobile/maxDprDesktop from the scene performance budget,
               clamped by the real devicePixelRatio. Passed to <Canvas dpr={...}>.
               Low-end devices (mobile UA, <=4 cores, <=4GB) use the mobile cap.
WebGL detect   detectWebGL() feature-tests webgl2/webgl/experimental-webgl once.
               When unavailable -> StaticFallback (no broken canvas). SceneStage
               also wraps the Canvas in a React error boundary as a second guard.
Context lost   onCreated registers a "webglcontextlost" listener ->
               store.triggerFallback() swaps to the static experience at runtime.
Reduced motion <Canvas frameloop="demand"> when prefers-reduced-motion is set:
               the camera snaps to its resting beat (no intro tween / no idle
               drift), hotspot pulse is disabled, and frames render on-demand
               only. Tracked live via a matchMedia change listener.
Mobile quality antialias enabled only on high-end; Bloom/EffectComposer enabled
               only on high-end AND non-reduced-motion (PostFX returns null
               otherwise) — postprocessing is the first thing dropped.
Disposal       R3F disposes geometries/materials/textures automatically on
               unmount; the context-lost listener is once:true. No manual GL.
Draw calls     drei <Grid> (1) + 4 wireframe tiers w/ edges + N hotspot markers;
               well under maxDrawCalls (120). No textures (gallery media is
               placeholder/lazy). No useFrame React state updates.
```

## GLB House Model Guards (TASK-CLAUDE-0203 + BACKLOG-ASSET-011/012/013)

```txt
Asset pipeline  FBX source (55 MB) → GLB via scripts/convert-house-model.mjs
                → Draco compression via gltf-pipeline → public/house.glb (4.2 MB).
                Draco decoder self-hosted from three/examples/jsm/libs/draco/gltf
                into public/draco/ (no CDN dependency).
Loader switch   useGLTF from @react-three/drei (GLTFLoader + DRACOLoader) replaces
                useLoader(FBXLoader). Decoder path set at module level in
                NeonModelHouse.tsx: useGLTF.setDecoderPath('/draco/').
Load budget     4.2 MB GLB + ~150 KB Draco WASM (one-time, cached) vs. 55 MB FBX.
                Approx. 12× payload reduction; parse cost drops proportionally.
```

## FBX House Model Guards (TASK-CLAUDE-0203)

```txt
Edge generation  EdgesGeometry is built once inside useMemo (keyed on the loaded
                 FBX + accent colors) — never regenerated per frame. No React
                 state updates in useFrame.
Memoization      The processed neon model (clone + edges + dark materials + fit)
                 is memoized; geometries are shared with the loader cache (clone
                 does not deep-copy BufferGeometry).
Disposal         On unmount, only resources we create are disposed (EdgesGeometry,
                 LineBasicMaterial, dark MeshBasicMaterial). Shared FBX geometries
                 are owned by the useLoader cache and are NOT disposed. R3F does
                 not auto-dispose <primitive> objects.
Texture budget   Raw FBX materials/textures are discarded (replaced with a flat
                 dark surface), so no large model textures are uploaded to the GPU.
Lights           Lights baked into the FBX are forced invisible to keep controlled
                 blueprint lighting and avoid extra light cost.
DPR / motion     Unchanged — DPR cap, reduced-motion demand frameloop, and gated
                 bloom from TASK-CLAUDE-0202 still apply with the model.
Fallback         Suspense -> procedural massing + caption while loading; error ->
                 procedural WireframeBuilding. Flag `useModelHouse` can disable FBX.

OPEN RISK (asset weight): public/house.fbx is ~56 MB. First load fetches + parses
the whole file client-side; EdgesGeometry over a high-poly model adds memory and
draw calls. Mitigate via the Blender/glTF+Draco cleanup in
WEBGL_SCENE_ARCHITECTURE.md before production. Re-audit draw calls / triangles /
texture memory against the budget once the cleaned asset lands.
```

## Tracking Hooks (partial)

```txt
Emitted to POST /events: scene_loaded, hotspot_clicked, gallery_opened,
unit_viewed, lead_submitted.
fallback_triggered / fps_estimate / device_class are detected client-side but
not yet sent to the backend (no event type defined in the API contract).
```
