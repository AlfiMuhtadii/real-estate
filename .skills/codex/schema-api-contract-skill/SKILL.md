---
name: schema-api-contract-skill
description: Keep Prisma schema, API contract, and frontend data needs aligned.
---

# Schema API Contract Skill

Use this skill whenever modifying database or API.

## Rules

```txt
Schema change requires ENTERPRISE_SCHEMA.md update.
API shape change requires API_CONTRACT.md update.
New enum requires docs update.
New status requires UI state consideration.
New relation requires seed data consideration.
```

## Review

Check:

```txt
tenant_id exists
indexes exist
created_at exists
updated_at exists if mutable
response envelope stable
error codes explicit
no tenant leakage
```
