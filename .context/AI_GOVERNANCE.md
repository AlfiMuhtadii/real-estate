# AI_GOVERNANCE.md

## Principle

AI can assist, recommend, summarize, and draft. AI must not silently make critical business decisions.

## AI Roles

### AI Concierge

Buyer-facing.

Allowed:

```txt
answer property questions from approved data
guide exploration
recommend unit options
collect preferences
suggest private viewing request
```

Forbidden:

```txt
invent price
invent availability
promise discount
give legal/financial final advice
change reservation status
send message without consent
```

### AI Sales Copilot

Internal-facing.

Allowed:

```txt
lead summary
next best action
follow-up draft
objection detection
unit recommendation reasoning
buyer intent analysis
```

Forbidden:

```txt
auto-mark lead as won
auto-change price
auto-send aggressive sales messages
override human approval
```

## Required AI Records

```txt
ai_prompt_templates
ai_prompt_versions
ai_jobs
ai_decision_logs
ai_guardrail_events
ai_output_reviews
```

## MVP Worker Governance

TASK-CODEX-0401 implements dummy, deterministic worker behavior only.

Allowed:

```txt
process queued ai_jobs with provider=dummy
write deterministic lead score and lead summary
write lead event records for dummy AI outputs
process queued outbound_messages through a dry-run dummy adapter
mark missing-consent jobs as cancelled
retry unexpected transient worker failures up to the configured max attempts
```

Forbidden:

```txt
call real AI providers
send real WhatsApp or SMS messages
infer consent from client-provided payloads
process lead AI jobs without AI_PROCESSING consent
process WhatsApp outbound messages without MARKETING_WHATSAPP consent
make final sales or pricing decisions automatically
```

MVP consent gates:

```txt
lead scoring and lead summary require granted AI_PROCESSING consent for the lead
WhatsApp outbound dry-run processing requires granted MARKETING_WHATSAPP consent
revoked consent records are treated as missing consent
```

## Guardrail Rules

AI output must be checked for:

```txt
hallucinated property claim
unsupported discount
wrong price
wrong availability
privacy leak
brand tone violation
unsafe instruction
missing consent
```

## Prompt Versioning

Every production prompt must have:

```txt
name
version
owner
input schema
output schema
allowed tools
risk level
last reviewed date
```

## Human Review Required

Required for:

```txt
WhatsApp template generation
price-related output
legal/financing claims
high-value lead recommendation policy
public-facing AI concierge scripts
```

## Production Worker Orchestration Governance

BACKLOG-WORKER-003 defines the production orchestration plan for Redis/BullMQ. This section is governance for future implementation; it does not enable real providers.

```txt
Production queue orchestration must preserve these rules:
- No real AI provider call unless a real provider adapter is explicitly enabled by configuration.
- No WhatsApp or outbound provider send unless a real provider adapter is explicitly enabled by configuration.
- Dummy provider fallback remains available for local/MVP operation.
- Consent must be checked before enqueue when possible and again immediately before processing.
- Revoked consent cancels queued work instead of retrying it.
- Workers must reload the durable DB row and tenant/project/lead scope before any provider call.
- Client payloads cannot override tenant scope, consent, provider selection, prompt version, message recipient, or rate-limit policy.

Queue governance:
- BullMQ job payloads should contain identifiers and routing metadata, not private AI prompts, outputs, WhatsApp bodies, or raw lead details.
- Detailed prompts, outputs, and provider responses belong only in approved DB records with tenant scope and retention policy.
- Structured logs and dead-letter payloads must redact private payload fields.
- DLQ replay must re-check consent, tenant scope, job status, prompt/version policy, and provider enablement before execution.

AI provider safety:
- AI output that can affect pricing, legal/financing claims, or buyer commitments requires human review.
- Provider retries must use idempotency keys where available.
- Unknown provider outcomes must be reconciled before retrying an action that could create duplicate external effects.
- Public-facing concierge behavior must remain disabled until approved prompt templates, guardrail checks, and review workflows exist.

Messaging safety:
- message.outbound can be production-enabled only after provider adapter, consent enforcement, template governance, rate limiting, and provider idempotency are implemented.
- Missing or revoked MARKETING_WHATSAPP consent cancels the message.
- Provider-specific delivery failures must not leak recipient/body content into logs or DLQ payloads.
```
