---
name: ai-worker-governance-skill
description: Build AI/worker/queue flows with consent, guardrails, idempotency, and observability.
---

# AI Worker Governance Skill

Use this skill for AI worker and messaging automation.

## Required Rules

```txt
No AI job without ai_job record.
No outbound message without consent check.
No external send inside user request.
No production provider without dummy fallback.
No unversioned prompt in production.
No unlogged AI decision.
```

## Worker Checklist

```txt
idempotency key
retry policy
status tracking
error_message
input_payload
output_payload
tenant_id
lead_id if relevant
trace_id/request_id
```
