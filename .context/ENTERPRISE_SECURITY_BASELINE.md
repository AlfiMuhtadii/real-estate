# ENTERPRISE_SECURITY_BASELINE.md

## Purpose

Security must be part of foundation, not a late patch.

## Required Controls

```txt
tenant boundary enforcement
object-level authorization
field-level authorization where needed
RBAC
audit logs
rate limits
session management
MFA-ready auth design
secret encryption
webhook signature verification
input validation
CSRF protection for dashboard mutations
```

## Tenant Boundary Rule

Every protected query must include tenant scope.

Bad:

```txt
find lead by id only
```

Good:

```txt
find lead by id + tenant_id
```

## Admin Mutation Rule

Every mutation must record:

```txt
actor_user_id
tenant_id
action
entity_type
entity_id
before_data
after_data
request_id
created_at
```

## Secrets Rule

Never commit:

```txt
DATABASE_URL production
OpenAI key
Gemini key
Meta token
JWT secret
S3 secret
```

Use:

```txt
.env.example
local .env ignored by git
secret manager later
```

## Webhook Rule

Every provider webhook must verify signature before processing.

## TASK-CODEX-0104 Implemented MVP Controls

```txt
Dashboard API routes fail closed without x-gpa-dev-user-email.
Dashboard auth resolves active user + active tenant membership from the database.
Optional x-gpa-dev-tenant-slug is validated against membership and does not accept tenant_id.
Dashboard read APIs enforce seeded RBAC permissions:
- project:read
- unit:read
- lead:read
- scene:read
Public project APIs validate slug format and serve only PUBLISHED projects.
Public event/lead writes are allowed only after resolving a PUBLISHED project.
```

## TASK-CODEX-0106 Implemented MVP Controls

```txt
Dashboard auth now accepts signed HS256 dashboard session tokens through:
- Authorization: Bearer <token>
- Cookie: gpa_dashboard_session=<token>
Signed session payloads require typ=dashboard_session, sub, email, sid, iat, and exp.
Production requires DASHBOARD_SESSION_SECRET and fails closed without a signed session.
The x-gpa-dev-user-email adapter remains available only outside NODE_ENV=production for local MVP compatibility.
Dashboard tenant context is still resolved through active user, active tenant membership, and RBAC rows in the database.
Optional tenantSlug in a signed token or dev header only selects among memberships; client tenant_id remains untrusted.
CSRF helper foundation now signs tokens bound to userId, tenantId, and sessionId when present.
Unsafe future dashboard mutation routes must call requireDashboardCsrf before mutating state.
```

## BACKLOG-AUTH-009 Implemented MVP Controls

```txt
POST /api/dashboard/auth/session validates dashboard email/password credentials.
Password hashes use dependency-free Node.js scrypt hashes stored in users.password_hash.
Seeded demo users have safe local-only password fixtures:
- admin@gpatheluxury.example / DemoAdmin123!
- sales@gpatheluxury.example / DemoSales123!
Successful login requires active user, password hash verification, active tenant membership, and active tenant.
tenantSlug may select among active memberships but client tenant_id is not accepted.
Successful login issues:
- signed dashboard session token
- HttpOnly gpa_dashboard_session cookie
- signed CSRF token for future unsafe dashboard methods
Successful session issuance writes an audit_logs row with entity_type=dashboard_session.
Login route enforces application/json, 8 KiB payload limit, and local in-memory rate limiting.
Production still requires DASHBOARD_SESSION_SECRET before issuing a signed session.
```

## TASK-CODEX-0110 / BACKLOG-AUTH-010 Production Auth Hardening

```txt
Dashboard auth production configuration now fails closed when required hardening controls are missing.

Session secret validation:
- NODE_ENV=production requires DASHBOARD_SESSION_SECRET.
- Missing, short, local-default, placeholder, default-like, and low-entropy-looking secrets are rejected.
- The local development fallback secret remains unavailable for production.

Login abuse controls:
- Dashboard login validates DASHBOARD_LOGIN_RATE_LIMIT_BACKEND in production.
- Accepted production backend declarations: redis, database, edge.
- Missing or unknown production backend declarations return INTERNAL_ERROR before credential parsing.
- Local/non-production keeps an in-memory request limiter as defense-in-depth for the MVP demo flow.

Account lockout foundation:
- Dashboard login validates DASHBOARD_ACCOUNT_LOCKOUT_BACKEND in production.
- Accepted production backend declarations: database, identity_provider, edge.
- Missing or unknown production backend declarations return INTERNAL_ERROR before credential checks.
- Local/non-production tracks repeated failed credentials in memory and temporarily locks the account after repeated failures.
- No Prisma schema changes were made; durable production lockout state must be implemented behind the selected backend.

Dev auth boundary:
- x-gpa-dev-user-email and x-gpa-dev-tenant-slug remain local-only.
- NODE_ENV=production never falls back to dev-header dashboard auth.

Unchanged:
- Demo credentials remain valid for local development.
- Signed dashboard sessions and CSRF tokens keep their existing behavior.
- No real external auth provider, Redis, identity provider, MFA, schema migration, package dependency, WhatsApp, AI, worker, or UI behavior was added.
```

## TASK-CODEX-0111 / BACKLOG-AUTH-011 Durable Auth Rate Limit And Lockout Backend

```txt
Dashboard auth now has a PostgreSQL-backed durable auth abuse-control backend.

New durable tables:
- login_rate_limit_buckets
- account_lockouts
- login_attempts

Login rate limit:
- DASHBOARD_LOGIN_RATE_LIMIT_BACKEND=database uses login_rate_limit_buckets.
- Buckets are keyed by scope, route, and hashed client identifier.
- The backend persists count, reset_at, and last_seen_at.
- RATE_LIMITED outcomes are recorded in login_attempts.
- Raw IP addresses are not stored.

Account lockout:
- DASHBOARD_ACCOUNT_LOCKOUT_BACKEND=database uses account_lockouts.
- Account state is keyed by SHA-256 hash of normalized email, not raw email.
- Failed credential attempts increment durable failure_count inside the active window.
- Reaching the configured threshold locks the account until locked_until.
- Successful login clears durable failure_count and locked_until.
- FAILED, LOCKED, and SUCCESS outcomes are recorded in login_attempts.

External backend declarations:
- DASHBOARD_LOGIN_RATE_LIMIT_BACKEND=redis or edge remains an external-enforcement declaration.
- DASHBOARD_ACCOUNT_LOCKOUT_BACKEND=identity_provider or edge remains an external-enforcement declaration.
- For app-owned durable enforcement, set both env vars to database.

Unchanged:
- Demo credentials remain valid for local development.
- Local/non-production still uses in-memory defense-in-depth by default.
- Dev-header dashboard auth remains unavailable in NODE_ENV=production.
- No Redis client, external identity provider, MFA, package dependency, real AI, WhatsApp, worker, storage, or UI behavior was added.
```

## TASK-CODEX-0107 Implemented MVP Controls

```txt
Dashboard mutation routes now exist for:
- POST /api/dashboard/projects
- PATCH /api/dashboard/projects/:id
- POST /api/dashboard/units
- PATCH /api/dashboard/units/:id
- PATCH /api/dashboard/leads/:id/status

Each implemented dashboard mutation:
- requires authenticated dashboard context
- requires the matching write permission: project:write, unit:write, or lead:write
- requires a valid x-csrf-token bound to userId, tenantId, and sessionId when present
- ignores client tenantId and uses authenticated tenant context only
- performs tenant-scoped object lookup before mutation
- writes AuditLog in the same Prisma transaction as the mutation

Unit mutations also write UnitStatusHistory and UnitPriceHistory where applicable.
Lead status mutations also write LeadStatusHistory and LeadEvent.
No real AI job enqueueing, WhatsApp behavior, workers, or dashboard UI mutations were added.
```

## BACKLOG-CMS-013 / BACKLOG-CMS-014 Implemented MVP Controls

```txt
Dashboard scene builder mutation routes now exist for:
- PATCH /api/dashboard/scenes/:projectId
- POST /api/dashboard/hotspots
- PATCH /api/dashboard/hotspots/:id
- DELETE /api/dashboard/hotspots/:id

Each implemented scene/hotspot mutation:
- requires authenticated dashboard context
- requires scene:write permission
- requires a valid x-csrf-token bound to userId, tenantId, and sessionId when present
- ignores client tenantId and uses authenticated tenant context only
- performs tenant-scoped object lookup and reference validation before mutation
- writes AuditLog in the same Prisma transaction as the mutation

Scene config PATCH also:
- increments SceneConfig.currentVersion
- writes SceneConfigVersion snapshot in the same transaction

Hotspot DELETE is a soft delete:
- sets scene_hotspots.is_active=false
- preserves historical interaction_event foreign-key references
```

## TASK-CODEX-0108 / BACKLOG-RBAC-001 Implemented MVP Controls

```txt
Dashboard media/gallery mutation routes now exist for:
- POST /api/dashboard/galleries
- PATCH /api/dashboard/galleries/:id
- DELETE /api/dashboard/galleries/:id
- POST /api/dashboard/galleries/:id/items
- PATCH /api/dashboard/galleries/:id/items/:itemId
- DELETE /api/dashboard/galleries/:id/items/:itemId
- PATCH /api/dashboard/galleries/:id/reorder
- POST /api/dashboard/media
- PATCH /api/dashboard/media/:id

Each implemented media/gallery mutation:
- requires authenticated dashboard context
- gallery mutation routes require gallery:write permission
- media upload and metadata mutation routes require media:write permission
- requires a valid x-csrf-token bound to userId, tenantId, and sessionId when present
- ignores client tenantId and uses authenticated tenant context only
- performs tenant/project/object lookup before mutation
- writes AuditLog in the same Prisma transaction as the mutation

Gallery lifecycle:
- Gallery deletion is allowed only when no SceneHotspot references the gallery.
- Gallery deletion removes GalleryItem rows first, then deletes the unreferenced Gallery.
- MediaAsset rows are retained and are not deleted by gallery or item deletion.

Media lifecycle:
- POST /api/dashboard/media creates MediaAsset rows for validated local uploads.
- Upload accepts multipart/form-data only.
- Upload rejects files over 10 MiB and unsupported MIME types.
- Optional projectId is validated in authenticated tenant scope.
- Local storage writes use LOCAL_UPLOAD_ROOT and return URLs based on LOCAL_UPLOAD_PUBLIC_BASE_URL.
- S3-compatible storage remains a disabled seam with no real credentials or provider network calls.
- PATCH /api/dashboard/media/:id updates metadata only.
- PATCH /api/dashboard/media/:id does not mutate storage provider, URL, or storageKey.
```

## BACKLOG-ASSET-020 Implemented MVP Controls

```txt
Secure local media proxy routes now exist for:
- GET /api/dashboard/media/:id/file
- GET /api/public/projects/:slug/media/:mediaId

Dashboard media file reads:
- require authenticated dashboard context
- require project:read permission
- ignore client tenantId and resolve MediaAsset/MediaAssetVariant inside authenticated tenant scope
- do not accept storageKey or local filesystem path from the client

Public media file reads:
- require a PUBLISHED project resolved by server-side tenant/project access
- serve only MediaAsset rows scoped to the published project or tenant-global media
- require MediaAsset.metadata.visibility=public
- resolve variants only through the scoped parent MediaAsset
- require variants to inherit an explicitly public parent MediaAsset
- do not accept storageKey, local filesystem path, or tenantId from the client

Both routes:
- support safe variant names only
- support local storage proxy reads only in MVP
- return raw file bytes on success and standard envelope errors on failure
- set X-Content-Type-Options=nosniff
- do not expose LOCAL_UPLOAD_ROOT or filesystem paths
```

## BACKLOG-ASSET-022 Implemented MVP Controls

```txt
Per-asset visibility is now enforced for public media exposure:
- Visibility lives in MediaAsset.metadata.visibility with allowed values public and private.
- Dashboard uploads default to private visibility.
- Dashboard media metadata updates validate visibility and default missing visibility to private.
- Public media proxy reads return MEDIA_NOT_FOUND unless the scoped MediaAsset is explicitly public.
- Public gallery detail filters private media items before returning overlay JSON.
- Dashboard authenticated file reads still allow private assets under project:read.
```

Pending production controls:

```txt
Apply requireDashboardCsrf to every future dashboard POST/PATCH/DELETE route.
Use DASHBOARD_LOGIN_RATE_LIMIT_BACKEND=database and DASHBOARD_ACCOUNT_LOCKOUT_BACKEND=database for app-owned durable auth abuse controls, or verify external Redis/edge/identity-provider enforcement before production exposure.
Add MFA policy before production exposure.
Rate limiting and bot protection for public writes
Custom-domain or verified-host tenant resolver for public projects
Signed expiring media URLs and production storage authorization for public assets
```

Tracked auth backlog:

```txt
BACKLOG-AUTH-001: Signed session foundation and login/session issuance exist; dashboard UI now uses the session route.
BACKLOG-AUTH-002: CSRF helper exists and is applied to current project/unit/lead status dashboard mutation APIs; future dashboard mutations must also use it.
BACKLOG-AUTH-003: Dashboard tenant context is membership-backed; revisit when real login/session issuance lands.
BACKLOG-AUTH-005: Add dashboard unauthorized/forbidden tests.
BACKLOG-AUTH-008: Local dev versus production auth docs are started; expand when login/session issuance is implemented.
BACKLOG-AUTH-009: Dashboard login/session issuance route implemented.
BACKLOG-AUTH-010: Production auth hardening added with secret validation, fail-closed backend declarations, local lockout foundation, and production dev-header rejection coverage.
BACKLOG-AUTH-011: PostgreSQL-backed login rate-limit buckets, account lockout state, and login-attempt records implemented for DASHBOARD_*_BACKEND=database.
```

## TASK-CODEX-0105 Implemented MVP Controls

```txt
Public overlay reads are tenant/project scoped and require PUBLISHED projects.
Public units APIs exclude HIDDEN units.
Public gallery APIs return public media fields only and do not expose tenant/admin fields.
Public lead/event POST endpoints now enforce:
- application/json content type
- byte-size limits
- honeypot fields: website, companyWebsite, _gotcha
- local in-memory rate limit
```

Pending production controls:

```txt
Replace in-memory public rate limiting with Redis, durable storage, or edge-provider limits.
Add production bot protection if abuse patterns justify it.
Add per-tenant public quota/traffic monitoring.
Keep no raw IP storage; current interaction/lead persistence hashes IP where stored.
```
