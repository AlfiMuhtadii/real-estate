# ARCHITECTURE.md

## Architecture Style

```txt
Modular monolith first, service-ready architecture.
```

Reason:

```txt
Solo developer friendly.
Faster MVP.
Still clean enough to split worker/API/render later.
```

## Recommended Stack

```txt
Next.js + TypeScript
PostgreSQL
Prisma
Redis + BullMQ
React Three Fiber
Three.js
Drei
GSAP
@react-three/postprocessing
Tailwind CSS
Vitest/Jest
Playwright
S3-compatible storage abstraction
```

## Main Modules

```txt
apps/web
  public website
  interactive showroom
  dashboard admin
  API routes

workers/
  lead scoring worker
  AI summary worker
  WhatsApp outbound worker
  asset optimization worker

packages/
  database
  domain
  auth
  rbac
  ui
  scene
  analytics
  integrations
```

## Domain Boundaries

```txt
Identity & Tenant
RBAC
Project CMS
Property Inventory
Media & Asset Pipeline
Scene Builder
WebGL Runtime
Lead & CRM
AI Automation
WhatsApp/Notification
Analytics
Approval & Versioning
Observability
Privacy & Consent
```

## Request Flow Example

```txt
User opens showroom
→ visitor_session created
→ scene_loaded event tracked
→ user clicks hotspot
→ interaction_event stored
→ gallery opens
→ user submits concierge request
→ lead created
→ lead_event created
→ ai_job queued
→ worker generates lead score/summary
→ outbound_message queued
→ WhatsApp dummy/real provider sends notification
→ dashboard updates
```

## Core Rule

No heavy external API operation should block the user request.

Use:

```txt
DB write
Queue job
Worker processing
Status dashboard
Retry/idempotency
```

## Production Worker Orchestration Target

BACKLOG-WORKER-003 sets the production orchestration plan. This is a plan only; no Redis/BullMQ code, dependency, credential, or deployment resource is implemented yet.

```txt
Durable source of truth:
- PostgreSQL remains the canonical system of record for tenant, lead, AI job, outbound message, media asset, audit, consent, and status data.
- Redis/BullMQ is the production scheduling and dispatch layer, not the only copy of business state.
- Worker code must update PostgreSQL status fields before and after processing.

Queue runtime:
- Redis with TLS/auth in managed production environments.
- BullMQ queues use deterministic job ids based on durable record ids or deduplication keys.
- BullMQ workers are deployed separately from the Next.js web/API process.
- Queue prefixes must include environment and app name to avoid cross-environment collisions.

Primary production queues:
- lead.scoring
- lead.summary
- message.outbound
- asset.optimize
- analytics.aggregate
- recommendation.generate later

Process topology:
- web-api: Next.js app, auth, dashboard/public APIs, enqueue request records.
- worker-ai: lead scoring, lead summary, recommendation, future AI copilot tasks.
- worker-messaging: outbound WhatsApp/message dispatch after consent enforcement.
- worker-assets: media optimization and future storage lifecycle work.
- worker-maintenance: queue reconciliation, stalled-job recovery, retention cleanup, metrics snapshots.

Reliability pattern:
- API requests write durable DB rows first.
- Enqueue to Redis/BullMQ after DB write succeeds.
- A reconciler periodically scans durable queued DB rows and repairs missing BullMQ jobs.
- Workers are idempotent and may be retried safely.
- Dead-letter queues preserve failed job metadata without private payload leakage.

Rollout pattern:
- Keep Prisma-backed local/manual workers as the MVP fallback.
- Introduce QUEUE_DRIVER=prisma|bullmq through runtime config only.
- Start BullMQ in shadow/canary mode for one tenant or non-critical queues before full rollout.
- Promote queue by queue, starting with asset.optimize, then lead.summary/lead.scoring, then message.outbound.
```

## Multi-Tenancy Rule

Every business table must include `tenant_id`.

Exceptions:

```txt
users
global permissions
system metadata
```

## Authorization Rule

Every protected action must verify:

```txt
authenticated user
tenant membership
role permission
object ownership/scope
optional field-level access
```

## Testing Rule

Every feature must include at least one of:

```txt
unit test
integration test
Playwright E2E
visual smoke check
```
