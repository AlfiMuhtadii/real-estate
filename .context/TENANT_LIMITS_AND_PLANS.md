# TENANT_LIMITS_AND_PLANS.md

## Purpose

Multi-tenant platforms need limits even before billing.

## Limit Types

```txt
projects
units
media storage
admin users
monthly leads
AI jobs
WhatsApp messages
scene configs
asset bandwidth
```

## Tables

```txt
plans
tenant_subscriptions
usage_counters
quota_limits
```

## MVP

Track usage but do not block yet.

Suggested MVP counters:

```txt
projects_count
units_count
media_storage_bytes
monthly_leads_count
monthly_ai_jobs_count
monthly_messages_count
```
