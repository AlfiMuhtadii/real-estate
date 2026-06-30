# ENTERPRISE_SCHEMA.md

## Database

Primary database:

```txt
PostgreSQL
```

ORM:

```txt
Prisma recommended for MVP
```

ID strategy:

```txt
UUID
```

## Multi-Tenant Rule

Every business table must include:

```txt
tenant_id
created_at
updated_at where mutable
```

Exceptions:

```txt
users
global permissions
system metadata
```

## Domain Tables

### Identity

```txt
tenants
users
login_rate_limit_buckets
account_lockouts
login_attempts
tenant_users
roles
permissions
role_permissions
user_sessions
login_rate_limit_buckets
account_lockouts
login_attempts
```

### Project CMS

```txt
projects
properties
units
rooms
media_assets
media_asset_variants
galleries
gallery_items
```

### Scene Builder / WebGL

```txt
scene_configs
scene_config_versions
scene_objects
scene_hotspots
camera_paths
visual_presets
scene_asset_dependencies
scene_performance_reports
webgl_fallback_events
```

### Lead & CRM

```txt
visitor_sessions
interaction_events
leads
lead_events
lead_interests
lead_status_history
lead_assignments
crm_tasks
concierge_requests
viewing_schedules
```

### AI

```txt
ai_jobs
ai_job_runs
ai_prompt_templates
ai_prompt_versions
ai_decision_logs
ai_guardrail_events
ai_output_reviews
recommendation_runs
recommended_units
```

### Sales Experience

```txt
digital_sales_rooms
sales_room_items
sales_room_access_logs
guided_tours
guided_tour_steps
```

### Inventory Intelligence

```txt
unit_price_history
unit_status_history
unit_reservations
unit_comparisons
unit_popularity_scores
```

### Messaging

```txt
whatsapp_accounts
message_templates
template_versions
outbound_messages
inbound_messages
```

### Governance

```txt
audit_logs
approval_requests
approval_steps
approval_comments
publish_versions
content_versions
```

### Privacy

```txt
consent_records
privacy_requests
data_retention_policies
data_anonymization_jobs
```

### Integrations

```txt
integrations
integration_credentials
integration_events
webhook_endpoints
webhook_deliveries
external_api_logs
```

### Operations

```txt
worker_heartbeats
queue_metrics
system_health_checks
integration_failures
```

### Tenant Limits

```txt
plans
tenant_subscriptions
usage_counters
quota_limits
```

## MVP Required Tables

For first working version:

```txt
tenants
users
tenant_users
roles
permissions
role_permissions
projects
properties
units
rooms
media_assets
media_asset_variants
galleries
gallery_items
scene_configs
scene_config_versions
scene_hotspots
camera_paths
visitor_sessions
interaction_events
leads
lead_events
lead_interests
lead_status_history
unit_status_history
unit_price_history
ai_jobs
message_templates
outbound_messages
audit_logs
consent_records
```

## TASK-CODEX-0102 Implemented Schema

The MVP Prisma schema now exists in:

```txt
prisma/schema.prisma
```

Generated migration:

```txt
prisma/migrations/20260620134500_enterprise_schema_mvp/migration.sql
```

Seed data:

```txt
prisma/seed.js
```

Implemented table coverage:

```txt
tenants
users
tenant_users
roles
permissions
role_permissions
projects
properties
units
unit_status_history
unit_price_history
rooms
media_assets
media_asset_variants
galleries
gallery_items
scene_configs
scene_config_versions
scene_hotspots
camera_paths
visitor_sessions
interaction_events
leads
lead_events
lead_interests
lead_status_history
ai_jobs
message_templates
outbound_messages
audit_logs
consent_records
```

Implementation notes:

```txt
Seed uses dummy-only AI and outbound message records.
No real WhatsApp provider call is implemented.
No real AI provider call is implemented.
Important scene, lead status, unit status, and unit price changes have version/history tables.
```

## Schema Rules

```txt
No business data without tenant_id.
No message sending without consent.
No AI decision without ai_decision_log.
No admin mutation without audit_log.
No scene config change without version.
No price/status change without history.
```

## MVP Enums

```txt
TenantStatus: active, suspended, archived
ProjectStatus: draft, published, archived
UnitStatus: available, reserved, sold, hidden
LeadStatus: new, contacted, qualified, visit_scheduled, negotiation, won, lost
AIJobStatus: queued, running, success, failed, cancelled
MessageStatus: queued, sent, delivered, read, failed, cancelled
ApprovalStatus: draft, pending, approved, rejected, published
ConsentType: analytics, marketing_whatsapp, ai_processing, personalization
LoginAttemptOutcome: success, failed, rate_limited, locked
```

## TASK-CODEX-0111 / BACKLOG-AUTH-011 Implemented Auth Security Schema

Migration:

```txt
prisma/migrations/20260626052000_auth_rate_limit_lockout/migration.sql
```

Implemented tables:

```txt
login_rate_limit_buckets
account_lockouts
login_attempts
```

Purpose:

```txt
login_rate_limit_buckets stores durable dashboard login request-rate buckets keyed by scope, hashed client identifier, and route.
account_lockouts stores durable dashboard account lockout state keyed by normalized email hash.
login_attempts stores security evidence for success, failed credentials, request rate limiting, and account lockout outcomes.
```

Privacy notes:

```txt
Raw client IP addresses are not stored.
Raw login email values are not stored in auth security tables.
Email correlation uses SHA-256 hash of normalized email.
Client request correlation uses SHA-256 hash of the selected IP/user-agent signal.
Successful login attempts may store user_id and tenant_id after credential and membership validation.
```
