# SALES_CONCIERGE_WORKFLOW.md

## Purpose

Luxury sales needs concierge workflows, not only form submission.

## Key Flows

```txt
Request Private Consultation
Request Personalized Brochure
Schedule Private Viewing
Ask AI Concierge
Open Private Digital Sales Room
Sales Follow-Up
```

## Concierge Request Payload

```json
{
  "leadId": "uuid",
  "projectId": "uuid",
  "requestType": "private_viewing",
  "preferredTime": "datetime|null",
  "message": "string|null",
  "context": {
    "interestedUnitIds": [],
    "roomInterest": []
  }
}
```

## Sales Assignment

Assignment can be:

```txt
manual
round_robin
project_based
high_value_lead_to_senior_sales
```

## SLA Examples

```txt
high intent lead: contact within 15 minutes
normal lead: contact within 2 hours
low intent lead: automated follow-up within 24 hours
```

## Private Digital Sales Room

For high-value lead:

```txt
create sales room
attach recommended units
attach personalized brochure
attach gallery
attach sales contact
track access logs
```
