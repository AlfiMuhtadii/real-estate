# APPROVAL_AND_VERSIONING.md

## Purpose

Enterprise systems need controlled publishing and rollback.

## Must Version

```txt
scene config
hotspot config
unit price
unit status
message template
automation flow
brand theme
brochure
copywriting
```

## Requires Approval

```txt
unit price change
unit sold/reserved status
public homepage scene
WhatsApp template
AI automation rule
brand theme
brochure
```

## Tables

```txt
approval_requests
approval_steps
approval_comments
content_versions
scene_config_versions
publish_versions
rollback_points
```

## MVP

Start with version records only.

Full approval workflow can be added after core CRUD works.
