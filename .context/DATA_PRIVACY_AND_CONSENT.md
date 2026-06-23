# DATA_PRIVACY_AND_CONSENT.md

## Purpose

The platform stores personal and behavioral lead data. Consent and privacy tracking must exist from the start.

## Personal Data

```txt
name
email
phone
budget signal
preferred unit
interaction behavior
AI summary
WhatsApp message history
```

## Consent Types

```txt
analytics_tracking
marketing_whatsapp
ai_processing
personalization
sales_contact
```

## Required Tables

```txt
consent_records
privacy_requests
data_retention_policies
data_anonymization_jobs
```

## Rules

```txt
No WhatsApp marketing without consent.
No AI personalization without consent.
No raw IP storage; use hash.
Normalize phone numbers.
Lowercase email.
Allow lead data export later.
Allow anonymization/delete flow later.
```

## MVP Behavior

```txt
Lead form must include consent checkbox.
Consent record must be stored.
Outbound message worker must check consent.
```
