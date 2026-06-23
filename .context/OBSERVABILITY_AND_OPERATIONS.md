# OBSERVABILITY_AND_OPERATIONS.md

## Purpose

The platform must be debuggable and operable.

## Trace IDs

Every request/job should carry:

```txt
request_id
trace_id
tenant_id
user_id if authenticated
lead_id if relevant
job_id if relevant
```

## Monitor

```txt
API latency
API error rate
database slow queries
worker health
queue backlog
AI job failures
WhatsApp delivery failures
scene load time
WebGL fallback rate
lead form conversion
```

## Tables / Logs

```txt
worker_heartbeats
queue_metrics
integration_failures
system_health_checks
external_api_logs
```

## Dashboard Widgets Later

```txt
Failed AI jobs
Failed messages
Queue backlog
Slow API routes
Scene performance
High-intent leads
Sales SLA breaches
```

## MVP

At minimum:

```txt
structured logs
health endpoint
job status fields
error_message column
request_id in API response
```

## BACKLOG-WORKER-002 MVP Worker Observability

```txt
Implemented local/MVP observability helpers:
- src/server/observability/worker-observability.ts
- runMvpWorkersOnce counter integration

Worker run counters:
- processed
- succeeded
- failed
- cancelled
- retried
- skipped

Structured worker log fields:
- timestamp
- level
- event
- requestId
- traceId
- tenantId
- userId when relevant
- queue
- jobId
- messageId
- mediaAssetId
- provider
- status
- errorCode
- errorMessage
- metadata

Privacy/redaction:
- metadata payload, input, output, body, recipient, email, phone, message, token, secret, and password are redacted.
- failed AI job reports do not select input or output payloads.
- failed outbound message reports do not select payload, recipient, or body.

Failed-job report:
- reportFailedWorkerJobs() returns failed AIJob rows and failed/cancelled OutboundMessage rows for local operations.
- The report is for manual/local operations and does not expose private message or AI payload content.

Still not implemented:
- External log sink.
- Metrics exporter.
- Dashboard worker failure widget.
- Durable queue metrics tables.
- Redis/BullMQ dead-letter reporting.
```

## BACKLOG-WORKER-003 Production Worker Operations Plan

```txt
Status:
- Production orchestration plan accepted.
- No external observability provider, Redis credential, BullMQ dependency, or worker deployment is implemented yet.

Production metrics to collect:
- queue depth by queue
- oldest waiting job age by queue
- active worker count by queue
- completed job count
- failed job count
- cancelled job count
- retry count
- dead-letter count
- stalled job count
- processing duration percentiles
- provider latency percentiles
- provider error rate
- worker heartbeat freshness
- reconciler repaired job count

Structured log requirements:
- Every worker attempt logs requestId/traceId when available.
- Every worker attempt logs tenantId and relevant durable ids.
- Logs include queue, jobId, status, provider, attempts, errorCode, and safe errorMessage.
- Logs do not include AI prompt text, AI output text, WhatsApp body, recipient, phone, email, raw lead payload, raw file path, or secrets.

Recommended dashboard widgets:
- Queue backlog by queue.
- Oldest waiting job age.
- Failed and DLQ jobs by queue.
- Worker heartbeat status.
- Provider error rate.
- Consent-cancelled job count.
- Reconciler repair count.
- Asset optimization failure count.

Alert thresholds:
- Oldest job age exceeds business SLA per queue.
- DLQ count increases above baseline.
- Worker heartbeat missing for any required queue.
- Provider error rate spikes.
- Stalled job count is non-zero for sustained period.
- Reconciler repair count spikes, indicating DB/Redis enqueue inconsistency.
- Message outbound failures increase after provider rollout.

Runbooks:
- Pause queue before bulk replay.
- Replay DLQ jobs only through authenticated, RBAC-protected admin tooling in a future task.
- For outbound messages, reconcile provider status before replay to avoid duplicate sends.
- For AI jobs, re-check prompt version, consent, and guardrail policy before replay.
- For asset jobs, verify source media still exists and belongs to the tenant/project before replay.
- Roll back by disabling BullMQ dispatch and keeping durable DB records intact.

Retention:
- Keep operational metrics long enough to investigate incidents and SLA issues.
- Keep private prompt/message/provider payloads out of logs and metrics.
- Apply privacy retention policy to AI output and message body records stored in PostgreSQL.
```
