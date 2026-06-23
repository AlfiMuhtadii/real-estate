# AI_HANDOFF_PROTOCOL.md

## Purpose

This document controls how Codex, Claude, and Antigravity/Agy work on the same repository without corrupting architecture.

## Mandatory Rule

Every AI agent must read these files before coding:

```txt
.context/PROJECT_BRIEF.md
.context/ARCHITECTURE.md
.context/CURRENT_STATE.md
.context/TASK_BOARD.md
.context/DECISION_LOG.md
.context/CHANGELOG_AI.md
```

Then read task-specific docs.

## Agent Ownership

### Codex

Owns:

```txt
backend
database
Prisma
API contracts
workers
integrations
tests for backend
```

### Claude

Owns:

```txt
R3F scene
Three.js logic
GSAP camera
shader/glow
WebGL performance
scene interaction
visual architecture
```

### Antigravity/Agy

Owns:

```txt
dashboard UI
Tailwind layout
browser QA
Playwright E2E
form flows
Scene Builder Lite admin UI
```

## File Safety Rules

1. Do not edit files outside the assigned task scope.
2. Do not rename domain concepts without updating docs.
3. Do not change database schema without updating `ENTERPRISE_SCHEMA.md`.
4. Do not change API response shape without updating `API_CONTRACT.md`.
5. Do not change scene JSON shape without updating `WEBGL_SCENE_ARCHITECTURE.md`.
6. Do not add new external dependency without updating `DECISION_LOG.md`.
7. Do not add AI/WhatsApp behavior without updating governance docs.
8. Do not commit secrets.

## Required Completion Report

Every agent must end with:

```txt
Task ID:
Files changed:
What changed:
Tests run:
Docs updated:
Risks:
Next recommended task:
```

## Required Docs Update

Always update:

```txt
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
```

Update as needed:

```txt
.context/ENTERPRISE_SCHEMA.md
.context/API_CONTRACT.md
.context/WEBGL_SCENE_ARCHITECTURE.md
.context/AI_WORKER_FLOW.md
.context/AI_GOVERNANCE.md
.context/RBAC_PERMISSION_MATRIX.md
.context/OBSERVABILITY_AND_OPERATIONS.md
```

## Conflict Rule

If docs and code disagree:

```txt
Stop.
Do not guess.
Update docs or code explicitly.
Record decision in DECISION_LOG.md.
```

## Human Review Rule

Human must approve before:

```txt
schema breaking changes
auth changes
RBAC changes
AI sending external messages
WhatsApp production integration
delete/migration destructive commands
secret handling
billing/tenant limit enforcement
```
