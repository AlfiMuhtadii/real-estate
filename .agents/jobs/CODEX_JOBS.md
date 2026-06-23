# CODEX_JOBS.md

## CODEX-01 — Repo Foundation

Goal:
Create the project foundation.

Deliverables:

```txt
Next.js TypeScript app
Tailwind configured
Prisma configured
PostgreSQL env example
health endpoint
basic test setup
```

Docs to update:

```txt
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
.context/DECISION_LOG.md
```

## CODEX-02 — Database Schema MVP

Deliverables:

```txt
tenant/user/rbac tables
project/property/unit/room tables
media/gallery tables
scene/hotspot tables
lead/event tables
ai_job/outbound_message/audit/consent tables
seed data
```

## CODEX-03 — API Foundation

Deliverables:

```txt
public project API
public scene API
lead create API
event tracking API
dashboard project/unit/lead API
consistent response envelope
request_id
tenant scope
```

## CODEX-04 — Worker Foundation

Deliverables:

```txt
BullMQ setup
lead scoring dummy worker
AI summary dummy worker
outbound message dummy worker
retry/idempotency
job status tracking
```

## CODEX-05 — Integration Adapters

Deliverables:

```txt
AI provider interface
dummy AI provider
WhatsApp provider interface
dummy WhatsApp provider
external API log structure
```
