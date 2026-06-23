---
name: privacy-consent-skill
description: Implement consent, privacy request, data retention, and safe lead data handling.
---


# Privacy Consent Skill

Use for lead data, tracking, AI processing, and messaging consent.

## Consent Types

```txt
analytics_tracking
marketing_whatsapp
ai_processing
personalization
sales_contact
```

## Rules

```txt
No marketing WhatsApp without consent.
No AI personalization without consent.
No raw IP storage; hash it.
Normalize phone numbers.
Lowercase email.
Record consent source and timestamp.
```

## Required Tables

```txt
consent_records
privacy_requests
data_retention_policies
data_anonymization_jobs
```
