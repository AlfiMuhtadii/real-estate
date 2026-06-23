---
name: enterprise-backend-foundation-skill
description: Backend foundation rules for multi-tenant enterprise real estate platform.
---

# Enterprise Backend Foundation Skill

Use this skill for backend/schema/API tasks.

## Required Rules

```txt
Every business table has tenant_id.
Every protected query scopes by tenant_id.
Every mutation writes audit log.
Every external side effect uses queue.
Every API response uses response envelope.
No secrets in repo.
```

## Backend Modules

```txt
auth
tenant
rbac
project
property
unit
media
scene
lead
ai
messaging
audit
consent
observability
```

## Completion Checklist

```txt
Schema validates
Types compile
Tests run
Docs updated
CHANGELOG_AI updated
CURRENT_STATE updated
```
