---
name: webgl-performance-audit-skill
description: Audit and optimize R3F/Three.js scenes for mobile-friendly luxury WebGL performance.
---

# WebGL Performance Audit Skill

Use this skill before marking any WebGL scene complete.

## Audit Checklist

```txt
DPR capped
postprocessing quality adjustable
texture sizes reviewed
large assets lazy-loaded
geometries disposed
materials disposed
no uncontrolled useFrame state updates
mobile fallback exists
reduced motion exists
static fallback exists
```

## Metrics to Capture

```txt
scene_load_time
fps_estimate
device_class
fallback_triggered
texture_memory_estimate
hotspot_click_latency
gallery_open_latency
```

## Rule

If the scene lags, reduce visual complexity. Do not defend slow luxury UI.
