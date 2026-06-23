# WEBGL_SCENE_ARCHITECTURE.md

## Visual Direction

```txt
Blueprint Neon / Cyber-Architectural
```

Core visual elements:

```txt
dark premium background
architectural grid floor
wireframe building silhouette
glowing hotspots
gold/amber or cyan neon accents
cinematic camera movement
real gallery bridge
```

## Runtime Stack

```txt
React Three Fiber
Three.js
@react-three/drei
@react-three/postprocessing
GSAP
Zustand or local scene store
```

## Scene Runtime Responsibilities

```txt
load scene config
render objects
render hotspots
handle camera path
handle hotspot click
open gallery/unit panel
track interaction events
apply performance budget
support fallback/reduced motion
```

## Scene Data Shape

```ts
type SceneConfig = {
  id: string
  style: 'blueprint_neon' | 'classic_gold' | 'resort_calm' | 'minimal_premium'
  cameraConfig: CameraConfig
  lightingConfig: LightingConfig
  postprocessingConfig: PostprocessingConfig
  performanceBudget: PerformanceBudget
}

type SceneHotspot = {
  id: string
  label: string
  position: [number, number, number]
  actionType: 'open_gallery' | 'open_unit' | 'open_form' | 'camera_focus'
  actionPayload: Record<string, unknown>
  glowConfig?: {
    color: string
    intensity: number
    pulse: boolean
  }
}
```

## Camera Architecture

Use named camera beats:

```txt
intro
facade
masterplan
living_room
master_bedroom
facilities
available_units
cta_final
```

Camera transition rule:

```txt
No abrupt jumps.
Use lerp/spring/GSAP timeline.
Respect reduced motion.
```

## Hotspot Rule

Hotspot must:

```txt
be visible but not noisy
have clear label
support keyboard/fallback interaction
emit interaction event
open meaningful content
```

## Gallery Bridge

Because the product avoids full realistic 3D modeling, real images carry realism.

Flow:

```txt
User clicks room hotspot
→ camera focuses
→ gallery panel opens
→ real room images shown
→ lead interest event stored
```

## Scene Builder Lite

Admin should eventually configure:

```txt
hotspot position
hotspot label
hotspot action
camera paths
visual preset
gallery binding
unit binding
CTA binding
```

## Runtime Integration (TASK-CLAUDE-0201, overlays updated TASK-CLAUDE-0204, a11y TASK-CLAUDE-0206, media UX TASK-CLAUDE-0207)

The showroom is wired to the live public scene API:

```txt
GET /api/public/projects/:slug/scene              -> scene payload
POST /api/public/projects/:slug/events            -> interaction tracking
POST /api/public/projects/:slug/leads             -> lead capture
GET /api/public/projects/:slug/units/:unitId      -> unit detail overlay
GET /api/public/projects/:slug/galleries/:id      -> gallery detail overlay
```

Gallery overlay (GalleryOverlay.tsx): fetches gallery on open; shows real images
from gallery.items[].media.url with WebP/AVIF variant selection; lazy + decoding=async;
onError falls back to neon gradient placeholder. Loading shows animated skeleton
(motion-safe:animate-pulse). Cached-image guard: checks imgRef.current.complete &&
naturalWidth > 0 on mount to handle browser-cached images before React onLoad fires.
Lightbox (TASK-CLAUDE-0207): clicking any image opens a single-image view within the
panel with "← All photos" header, counter "N / M", optional caption block, and Prev/Next
navigation. ArrowLeft/ArrowRight/Escape are handled by a window capture-phase listener
(Escape stops propagation so OverlayShell stays open). "Request a private viewing" CTA
is hidden while lightbox is open. Each grid image is a <button> showing caption below.
URL rewriting (TASK-CLAUDE-0207): toPublicGalleryDetail rewrites uploaded media URLs
to /api/public/projects/{slug}/media/{mediaId} (variants: ?variant={name}). Demo
(/demo/...) and external (http/https) URLs are never rewritten.

Unit overlay (UnitOverlay.tsx): fetches unit detail on open; renders bedrooms,
bathrooms, area, floor, building, price (IDR short-form), rooms list.
If unitId/galleryId is null on the hotspot, overlay degrades gracefully to
placeholder copy. Error state also degrades silently. Skeleton uses motion-safe:animate-pulse.

OverlayShell.tsx (TASK-CLAUDE-0206): WAI-ARIA dialog pattern implemented.
  role="dialog" aria-modal="true" on the panel div.
  aria-labelledby={headingId} ties the dialog to the visible h2 (useId() stable ID).
  Backdrop: tabIndex={-1} + aria-hidden="true" — removed from keyboard/AT, but keeps
    aria-label="Close panel" attribute for CSS selector / E2E test compatibility.
  Focus: panelRef.current.focus() on mount; Tab focus trap via querySelectorAll(FOCUSABLE)
    cycling first↔last; Escape closes via window-level keydown listener.
  Note: do NOT pass aria-hidden="true" to R3F <Canvas> — R3F spreads extra props onto
    its outer wrapper div, which would hide all drei Html portal hotspot buttons from AT.

Layering (kept isolated so backend payload changes touch one file):

```txt
src/lib/api/client/**   transport + typed DTOs + envelope unwrap
src/lib/scene/adapter   ScenePayloadDto -> SceneRuntimeConfig (ONLY mapping point)
src/lib/scene/types     normalized runtime model used by renderer + overlays
src/stores/scene        useSyncExternalStore store (status/scene/overlay/focus)
src/components/scene     SceneStage (dynamic R3F canvas + error boundary), static fallback
src/components/scene/webgl  real React Three Fiber renderer (see below)
src/components/showroom  states, overlays (gallery/unit/lead form), CTA
src/app/(public)/showroom/[slug]  public route
```

WebGL implementation (TASK-CLAUDE-0202 — real R3F/Three.js):

```txt
Dependencies: three 0.184, @react-three/fiber 9, @react-three/drei 10,
@react-three/postprocessing 3, gsap 3 (+ @types/three dev). React 19 compatible.

src/components/scene/SceneStage.tsx
  Client wrapper. Loads the canvas via next/dynamic({ ssr:false }) so three.js
  never runs during SSR (and stays code-split out of First Load JS). Wraps it in
  a CanvasErrorBoundary that routes to the static fallback on any renderer error.

src/components/scene/webgl/ShowroomCanvas.tsx  (default export, dynamically imported)
  <Canvas> with capped dpr, frameloop 'demand' under reduced motion / 'always'
  otherwise, gl powerPreference high-performance, webglcontextlost -> fallback.

src/components/scene/webgl/SceneContents.tsx  scene graph assembly
src/components/scene/webgl/BlueprintGrid.tsx  drei <Grid> architectural floor
src/components/scene/webgl/WireframeBuilding.tsx  procedural stacked massing + <Edges>
src/components/scene/webgl/SceneHotspot.tsx  emissive marker + drei <Html> a11y button
src/components/scene/webgl/CameraRig.tsx  GSAP camera beats + hotspot focus (interrupt-safe)
src/components/scene/webgl/PostFX.tsx  restrained Bloom, gated to high-end + motion
src/components/scene/webgl/cameraFraming.ts  pure framing/focus math from the config

The renderer consumes ONLY SceneRuntimeConfig. The adapter/client/store contract
is unchanged from TASK-CLAUDE-0201; the temporary dependency-free BlueprintRenderer
(+ glsl.ts) and the manual HotspotLayer projection were removed.
```

## House Model (TASK-CLAUDE-0203 — FBX neon wireframe)

The building mass can be sourced from the real FBX model at `public/house.fbx`
(served at `/house.fbx`) instead of the procedural massing. No new dependency:
FBXLoader (and its fflate/NURBS deps) ship inside the existing `three` package.

```txt
src/components/scene/webgl/houseModelConfig.ts
  useModelHouse flag (true = FBX neon house, false = procedural WireframeBuilding)
  + HOUSE_MODEL transform/style config (targetSize, scaleMultiplier, rotation,
    offset, edgeThresholdDeg, edgeOpacity, surfaceOpacity, accentEvery).

src/components/scene/webgl/NeonModelHouse.tsx
  useLoader(FBXLoader, '/house.fbx') (client-only, inside the Canvas, Suspense).
  buildNeonModel(): clones the cached FBX (never mutates the loader cache; geometry
  stays shared), suppresses baked-in lights, replaces every mesh material with a
  dark architectural surface (hides raw textures), and adds a memoized
  EdgesGeometry LineSegments child per mesh for the cyan/gold neon edges.
  Auto-fit by Box3: rotate (config) -> center on origin -> rest on grid (y=0) ->
  scale largest dimension to HOUSE_MODEL.targetSize. Manual offset/scale on top.

src/components/scene/webgl/ModelLoading.tsx     Suspense fallback (procedural + caption)
src/components/scene/webgl/ModelErrorBoundary.tsx  on FBX failure -> procedural fallback
```

Switching FBX <-> procedural is a one-line flag (`useModelHouse`). The FBX path is
wrapped in `<ModelErrorBoundary fallback={<WireframeBuilding/>}><Suspense
fallback={<ModelLoading/>}>...`, so loading shows the procedural massing + a caption
and any load/parse error degrades to the procedural wireframe. Camera beats and
hotspots are unaffected (they live alongside the building in SceneContents).

Asset pipeline (BACKLOG-ASSET-011/012/013 — complete):
```txt
Source:   public/house.fbx (55 MB, Autodesk FBX with embedded textures)
Pipeline: node scripts/convert-house-model.mjs
            → strips materials + lights, exports via Three.js GLTFExporter
          npx gltf-pipeline -i public/house.glb -o public/house.glb --draco.compressMeshes
            → Draco mesh compression
Output:   public/house.glb (4.2 MB, 12× smaller than FBX)

Draco decoder: three/examples/jsm/libs/draco/gltf → public/draco/ (self-hosted).
Loader: useGLTF from @react-three/drei (GLTFLoader + DRACOLoader).
        Decoder path set at module level in NeonModelHouse.tsx.

Note: A Blender decimate pass would further reduce geometry complexity and draw
calls. The current GLB preserves full FBX mesh density (104 meshes). For
production, run Blender decimate + re-export before the gltf-pipeline step.
```

## API Payload vs Architecture Doc (documented mismatch, no backend change)

```txt
Doc SceneHotspot uses: actionType / actionPayload / glowConfig
Live API returns:       kind / payload (payload.panel) / position {x,y,z}; no glow

Adapter resolution (src/lib/scene/adapter.ts):
- payload.panel "gallery|unit|form|view" -> open_gallery|open_unit|open_form|camera_focus
- else kind "room_gallery|unit_focus|lead_form|view_focus" -> action type
- glow synthesized from scene style accent when payload.glow is absent
- position accepts {x,y,z} OR [x,y,z]
- camera path points accept {position:[...], target:[...]}

Seeded SceneConfig.config.scene.hotspots is [] ; hotspots come from the
SceneHotspot table (3 seeded rows). cameraPaths come from the CameraPath table.
```

## Anti-Patterns

```txt
Do not hardcode all scene data in React components.
Do not rely on huge GLB models for MVP.
Do not ignore mobile performance.
Do not make hotspots visually loud.
Do not create animation that blocks content access.
```
