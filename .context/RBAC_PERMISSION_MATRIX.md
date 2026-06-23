# RBAC_PERMISSION_MATRIX.md

## Roles

```txt
owner
admin
marketing_manager
sales
viewer
developer_operator
```

## Permission Key Format

```txt
Canonical keys use domain:action format.
TASK-CODEX-0104 guards and seed data use this format.
```

## MVP Seeded Permission Keys

```txt
project:read
project:write
unit:read
unit:write
scene:read
scene:write
lead:read
lead:write
gallery:write
media:write
```

## Future Granular Permission Keys

### Project

```txt
project:create
project:update
project:publish
project:archive
```

### Unit

```txt
unit:create
unit:update
unit:update_price
unit:update_status
```

### Lead

```txt
lead:assign
lead:update_status
lead:export
lead:delete
```

### Scene

```txt
scene:update
scene:publish
hotspot:create
hotspot:update
hotspot:delete
```

### Media / Gallery

```txt
gallery:create
gallery:update
gallery:delete
gallery_item:update
media:update_metadata
media:upload
media:delete
```

### AI

```txt
ai_job:read
ai_prompt:update
ai_output:review
automation:update
```

### Messaging

```txt
message:read
message:send
message_template:update
message_template:approve
```

### Admin

```txt
user:invite
role:update
audit:read
tenant:update
billing:read
```

## Default Mapping

```txt
owner: all
admin: all except billing/owner-level security
marketing_manager: project, scene, lead, gallery, media, message template
sales: lead read/update, task, concierge, sales room
viewer: read-only
developer_operator: scene, integration, observability, logs
```

## MVP Seed Mapping

```txt
owner: all seeded permissions, including gallery:write and media:write
admin: all seeded permissions, including gallery:write and media:write
marketing_manager: project/scene/lead read-write plus gallery:write and media:write
sales-concierge: existing project/unit/scene/lead MVP permissions; no gallery:write or media:write
```
