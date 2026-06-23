---
name: scene-builder-lite-ui-skill
description: UI workflow for Scene Builder Lite: hotspots, camera paths, preview, and scene config editing.
---

# Scene Builder Lite UI Skill

Use this skill when building the admin scene editor.

## Layout

```txt
Left: scene tree / hotspot list
Center: preview panel
Right: properties editor
Bottom: camera path timeline
```

## Hotspot Fields

```txt
label
description
position x/y/z
action type
gallery binding
unit binding
glow color
active state
display order
```

## Camera Fields

```txt
beat name
position
lookAt
duration
easing
trigger
```

## Save Rule

Save creates scene config version.
