---
name: r3f-blueprint-showroom-skill
description: Build R3F Blueprint Neon / Cyber-Architectural showroom scenes with camera paths, hotspots, and gallery bridge.
---

# R3F Blueprint Showroom Skill

Use this skill when working on the WebGL showroom.

## Required Components

```txt
ShowroomCanvas
BlueprintGrid
WireframeBuilding
SceneHotspot
CameraRig
GalleryPanel
ScenePerformanceGate
ReducedMotionFallback
```

## Scene Rules

```txt
Prefer procedural geometry.
Keep config JSON-driven.
Avoid giant GLB files.
Use real gallery images for realism.
Use hotspots as navigation and intent tracking.
```

## Camera Rules

Camera must use named beats:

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

## Event Rules

Emit events:

```txt
scene_loaded
camera_transition_started
camera_transition_completed
hotspot_hovered
hotspot_clicked
gallery_opened
unit_viewed
form_opened
form_submitted
```

## Performance Rules

```txt
Cap DPR.
Reduce postprocessing on mobile.
Dispose resources.
Lazy-load gallery media.
Respect reduced motion.
Provide no-WebGL fallback.
```
