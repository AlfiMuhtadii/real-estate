# SCENE_BUILDER_LITE.md

## Purpose

Scene Builder Lite lets non-technical users configure interactive showroom scenes without editing code.

## Not a Full 3D Editor

This is not Blender.

It should configure:

```txt
scene preset
camera beats
hotspot positions
hotspot actions
gallery bindings
unit bindings
CTA panels
theme tokens
postprocessing strength
fallback behavior
```

## MVP UI

```txt
left panel: scene object/hotspot list
center: preview canvas
right panel: selected item properties
bottom: camera path timeline
```

## Hotspot Editor

Fields:

```txt
label
description
position x/y/z
action type
gallery/unit/form binding
glow color
visibility
display order
```

## Camera Path Editor

Fields:

```txt
beat name
position
lookAt
duration
easing
trigger
```

## Save Rule

Scene Builder must save JSON config and create version record.
