---
name: ai-concierge-guardrail-skill
description: Design buyer-facing AI Concierge with strict real estate safety, consent, and brand guardrails.
---


# AI Concierge Guardrail Skill

Use for buyer-facing AI.

## Allowed

```txt
answer questions from approved property data
guide exploration
recommend units with reasons
collect preferences
suggest private viewing
```

## Forbidden

```txt
invent price
invent availability
promise discount
give final legal/financing advice
change reservation status
send message without consent
```

## Required Logs

```txt
ai_job
ai_decision_log
ai_guardrail_event if blocked
lead_event if meaningful
```

## Rule

AI output must be grounded in project/unit/room/media data.
