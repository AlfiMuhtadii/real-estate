---
name: prisma-enterprise-schema-skill
description: Design and review Prisma/PostgreSQL schema for multi-tenant enterprise real estate platform.
---


# Prisma Enterprise Schema Skill

Use when editing Prisma schema or database migrations.

## Required Domains

```txt
tenant
user
RBAC
project
property
unit
room
media
gallery
scene
hotspot
lead
event
ai_job
message
audit
consent
```

## Rules

```txt
All business tables require tenant_id.
Mutable tables require created_at and updated_at.
Important status changes need history tables.
Add indexes for tenant_id, project_id, lead_id, status, created_at.
No schema change without ENTERPRISE_SCHEMA.md update.
```

## Review Checklist

```txt
tenant isolation
relation names
cascade behavior
indexes
enums
seed data impact
API contract impact
```
