---
name: api-contract-guardian-skill
description: Protect API contract consistency across backend, dashboard, WebGL runtime, and workers.
---


# API Contract Guardian Skill

Use when changing API routes or response shapes.

## Rules

```txt
All responses use envelope.
All errors use explicit codes.
All protected APIs require tenant context.
Public APIs expose only safe fields.
Mutation APIs write audit logs.
External side effects enqueue jobs.
```

## Required Docs Update

```txt
.context/API_CONTRACT.md
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
```

## Forbidden

```txt
Do not silently change response field names.
Do not return internal tenant/security fields publicly.
```
