# AI_WORKER_FLOW.md

## Purpose

Defines worker and queue behavior for AI, messaging, and automation.

## Queue Stack

```txt
MVP implementation: Prisma-backed ai_jobs and outbound_messages tables.
Production target: Redis + BullMQ.
```

## Core Queues

```txt
lead.scoring
lead.summary
recommendation.generate
message.outbound
asset.optimize
analytics.aggregate
```

## Worker Rule

External API calls must not block user-facing requests.

Request flow:

```txt
API writes data
API writes/enqueues durable job record
Worker processes job record
Worker writes result
Dashboard shows status
```

## AI Job Types

```txt
lead_scoring
lead_summary
brochure_personalization
message_generation
conversation_analysis
unit_recommendation
sales_next_action
```

## Idempotency

Every job must have:

```txt
job_id
tenant_id
deduplication_key
retry_count
status
input_payload
output_payload
error_message
```

MVP idempotency:

```txt
lead AI jobs store deduplicationKey inside ai_jobs.input
lead scoring key: tenant:lead:lead_id:ai:lead_scoring
lead summary key: tenant:lead:lead_id:ai:lead_summary
outbound message key: tenant:outbound-message:outbound_message_id
asset optimization key: tenant:media:media_asset_id:asset:optimize
existing queued/running/success dummy AI jobs are reused instead of duplicated
asset optimization reuses unique MediaAssetVariant(mediaAssetId, name) and skips existing variants
```

## Retry Rules

```txt
transient provider error -> retry
validation error -> fail fast
missing consent -> cancel
missing tenant/project -> fail
unsafe AI output -> review_required
```

## MVP Worker Behavior

Start with dummy providers:

```txt
Dummy AI provider returns deterministic lead score.
Dummy AI summary provider returns deterministic lead summary.
Dummy WhatsApp provider marks queued outbound message as dry-run sent.
No production message is sent.
```

Implemented MVP workers:

```txt
src/server/jobs/lead-ai-jobs.ts enqueues lead scoring and lead summary AIJob records.
src/server/jobs/asset-optimization-jobs.ts defines the asset.optimize job envelope and variant targets.
src/server/workers/lead-ai-worker.ts processes queued dummy lead scoring and summary jobs.
src/server/workers/outbound-message-worker.ts processes queued dummy outbound messages.
src/server/assets/asset-optimizer.ts processes local uploaded image assets into MediaAssetVariant rows.
src/server/workers/run-once.ts runs asset, AI, and outbound worker loops once for local/manual execution.
src/server/observability/worker-observability.ts aggregates local worker counters, structured logs, and failed-job reports.
```

MVP retry behavior:

```txt
attempt count is incremented when processing starts
retryable unexpected errors return to queued until max attempts
exhausted retryable errors become failed
missing AI consent cancels lead AI jobs
missing WhatsApp consent cancels WhatsApp outbound messages
missing tenant/project/lead references fail fast
```

Provider rules:

```txt
provider is "dummy"
no network calls are made
no real WhatsApp message is sent
no real AI provider is called
Redis/BullMQ adapter can be added later without changing provider governance rules
```

## Asset Optimization MVP Behavior

```txt
BACKLOG-ASSET-019 adds a local/manual asset optimization worker foundation.

Queue contract:
- queue: asset.optimize
- deduplicationKey: tenant:media:media_asset_id:asset:optimize
- payload includes mediaAssetId, target variant names, and mode=local_copy_placeholder

Processing:
- Detects local MediaAsset rows with image MIME types accepted by upload validation.
- Respects tenantId, projectId, and mediaAssetId scope.
- Creates missing MediaAssetVariant rows for webp_1920, webp_1024, and thumbnail.
- Re-running the worker skips existing variants and does not duplicate rows.
- Unsupported media assets are skipped.
- Failures are returned in the structured run summary and recorded in AuditLog.

Safety:
- Original MediaAsset storageKey, url, provider, mimeType, and binary are not modified.
- Local file paths are internal only and are not returned as public data.
- No cloud processing, external image service, Redis/BullMQ orchestration, or production worker runtime is enabled.
- MVP variant generation copies source bytes as a placeholder; real resize/transcode is future work.
```

## MVP Worker Observability

```txt
BACKLOG-WORKER-002 adds local/MVP worker observability helpers.

Implemented:
- WorkerRunCounters with processed, succeeded, failed, cancelled, retried, and skipped counts.
- Counter aggregation for lead AI worker results.
- Counter aggregation for outbound message worker results.
- Counter aggregation for asset optimization worker summaries.
- runMvpWorkersOnce returns:
  - legacy top-level summary fields
  - total counters
  - per-queue counters
  - a structured run-completed log entry
- Failed worker reporting for:
  - failed AIJob rows
  - failed or cancelled OutboundMessage rows
- Structured log helper fields include requestId, traceId, tenantId, queue, jobId, messageId, mediaAssetId, provider, status, errorCode, and errorMessage.

Privacy:
- Structured log metadata redacts private keys such as payload, input, output, body, recipient, email, phone, message, token, secret, and password.
- Failed-job reports intentionally do not select AI input/output or outbound payload/recipient/body.

Still local/manual only:
- No external logging provider.
- No production telemetry credentials.
- No Redis/BullMQ orchestration.
- No dashboard widget for worker failures yet.
```

## Production Behavior Later

```txt
Verify consent.
Generate AI output.
Run guardrails.
Queue outbound message.
Send via WhatsApp provider.
Record provider_message_id.
Update lead event.
```

## BACKLOG-WORKER-003 Production Orchestration Plan

```txt
Status:
- Planning accepted.
- No Redis/BullMQ implementation code is added yet.
- No dependency, package, schema, credential, or production worker runtime is added yet.

Runtime target:
- Redis/BullMQ handles production scheduling, delayed jobs, retries, concurrency, and dead-letter routing.
- PostgreSQL remains the durable source of truth for business state and job/message status.
- Prisma-backed local/manual workers remain the MVP fallback until BullMQ implementation is explicitly assigned.

Queue naming:
- lead.scoring
- lead.summary
- message.outbound
- asset.optimize
- analytics.aggregate
- recommendation.generate later

BullMQ job identity:
- BullMQ jobId must be deterministic.
- AI jobs use AIJob.id or the existing deduplication key stored in ai_jobs.input.
- Outbound messages use OutboundMessage.id or tenant:outbound-message:outbound_message_id.
- Asset optimization uses tenant:media:media_asset_id:asset:optimize.
- Deterministic job IDs prevent duplicate dispatch during API retry, reconciler repair, or worker restart.

DB and queue consistency:
- API route writes durable DB job/message/media state first.
- API route enqueues BullMQ job only after DB write succeeds.
- Worker always reloads the durable DB row before processing.
- Worker checks current DB status and scope before executing external work.
- Reconciler scans QUEUED DB rows and recreates missing BullMQ jobs.
- Reconciler must not process jobs directly; it only repairs queue dispatch state.

Recommended future schema support:
- worker_heartbeats for live worker health.
- queue_metrics for queue depth, retry, and DLQ snapshots.
- ai_job_runs for per-attempt AI execution history.
- integration_failures for provider-level failures.
- external_api_logs for provider request metadata without private payloads.
- A general outbox table may be added if DB/Redis dual-write reliability becomes insufficient.

Worker processes:
- worker-ai consumes lead.scoring, lead.summary, and future recommendation.generate.
- worker-messaging consumes message.outbound.
- worker-assets consumes asset.optimize.
- worker-maintenance runs reconciliation, queue cleanup, and metrics snapshot jobs.

Concurrency:
- Configure per queue through runtime env only.
- AI concurrency starts low because provider rate limits and governance checks are higher risk.
- Messaging concurrency starts lower than AI and must honor provider rate limits and consent checks.
- Asset concurrency can be higher but must respect CPU, memory, and storage bandwidth.
- Production worker autoscaling should use queue depth and oldest job age, not just CPU.

Retry policy:
- Retry transient provider/network/timeout errors with exponential backoff and jitter.
- Fail fast for invalid payloads, missing tenant/project/lead scope, unsupported job type, or unsafe state.
- Cancel instead of retry when required consent is missing or revoked.
- Preserve current DB attempt/status/error fields on every attempt.
- Store private input/output only in approved DB fields, never in logs.

Suggested retry defaults:
- AI jobs: 3 attempts, exponential backoff with jitter, then dead-letter.
- Outbound messages: 3 attempts, provider-aware backoff, then dead-letter or cancelled based on consent/state.
- Asset optimization: 2 attempts for storage/transcode failures, then dead-letter.
- Maintenance jobs: conservative retries with alerts, never infinite loops.

Dead-letter queues:
- Every production queue has a corresponding DLQ:
  - lead.scoring.dlq
  - lead.summary.dlq
  - message.outbound.dlq
  - asset.optimize.dlq
  - analytics.aggregate.dlq
- DLQ payload stores ids, tenantId, projectId/leadId/mediaAssetId when relevant, job type, provider, attempts, error code, and timestamps.
- DLQ payload must not store WhatsApp body, recipient, AI prompt, AI output, raw upload path, or private lead payload.
- DLQ replay must be an authenticated, RBAC-protected dashboard/admin operation in a future task.
- Replay must reload DB state, re-check consent, and use the original idempotency key.

Stalled job handling:
- BullMQ stalled jobs should be detected by worker-maintenance and BullMQ events.
- Stalled jobs are retried only if durable DB state still permits processing.
- Stalled external-provider calls require provider idempotency keys where available.
- Unknown provider outcomes must be reconciled through provider status APIs before re-sending messages.

Rollout:
- Phase 0: keep current Prisma-backed local/manual workers.
- Phase 1: add BullMQ adapter behind QUEUE_DRIVER=bullmq but keep disabled by default.
- Phase 2: shadow enqueue non-critical jobs while Prisma workers remain source of execution.
- Phase 3: canary asset.optimize for one tenant.
- Phase 4: canary lead.summary and lead.scoring with dummy or disabled external provider behavior.
- Phase 5: canary message.outbound only after WhatsApp provider adapter, consent enforcement, and provider idempotency are complete.
- Phase 6: enable per-queue production rollout with dashboard monitoring and rollback.

Rollback:
- Set QUEUE_DRIVER=prisma to stop new BullMQ dispatch.
- Pause BullMQ queues before worker shutdown when possible.
- Drain or replay only after checking durable DB status.
- Never delete DB job/message records during rollback.

Environment/config requirements:
- QUEUE_DRIVER=prisma|bullmq
- REDIS_URL or managed Redis connection secret at runtime only
- REDIS_TLS_ENABLED
- BULLMQ_PREFIX
- WORKER_CONCURRENCY_AI
- WORKER_CONCURRENCY_MESSAGING
- WORKER_CONCURRENCY_ASSET
- WORKER_MAX_ATTEMPTS_AI
- WORKER_MAX_ATTEMPTS_MESSAGING
- WORKER_MAX_ATTEMPTS_ASSET
- WORKER_METRICS_ENABLED

Secrets:
- Do not commit Redis URLs, provider API keys, WhatsApp sessions, AI keys, or production worker credentials.
- Store secrets in deployment secret manager only.
```
