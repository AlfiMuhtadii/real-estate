# API_CONTRACT.md

## Purpose

This file defines the API contract that frontend, dashboard, WebGL runtime, and workers must follow.

## Contract Rules

```txt
All protected routes require auth.
All tenant-scoped routes require tenant context.
All mutation routes must write audit logs.
All external side effects should enqueue jobs.
All responses must use consistent envelope.
Exception: successful media file proxy responses return raw bytes; their errors still use the envelope.
```

## Response Envelope

```json
{
  "ok": true,
  "data": {},
  "error": null,
  "requestId": "string"
}
```

Error:

```json
{
  "ok": false,
  "data": null,
  "error": {
    "code": "STRING_CODE",
    "message": "Human readable message",
    "details": {}
  },
  "requestId": "string"
}
```

Current stable error codes include:

```txt
BAD_REQUEST
DB_UNAVAILABLE
FORBIDDEN
GALLERY_NOT_FOUND
GALLERY_ITEM_NOT_FOUND
HOTSPOT_NOT_FOUND
INTERNAL_ERROR
LEAD_CREATE_FAILED
LEAD_NOT_FOUND
MEDIA_NOT_FOUND
METHOD_NOT_ALLOWED
PAYLOAD_TOO_LARGE
PROJECT_NOT_FOUND
RATE_LIMITED
SCENE_NOT_FOUND
TENANT_NOT_FOUND
UNAUTHORIZED
UNSUPPORTED_MEDIA_TYPE
UNIT_NOT_FOUND
VALIDATION_ERROR
```

## System APIs

```txt
GET /api/health
```

Health response:

```json
{
  "ok": true,
  "data": {
    "service": "gpa-the-luxury",
    "status": "ok",
    "timestamp": "ISO-8601 datetime"
  },
  "error": null,
  "requestId": "uuid"
}
```

## Public APIs

```txt
GET  /api/public/projects/:slug
GET  /api/public/projects/:slug/scene
GET  /api/public/projects/:slug/units
GET  /api/public/projects/:slug/units/:unitId
GET  /api/public/projects/:slug/galleries/:galleryId
GET  /api/public/projects/:slug/media/:mediaId
POST /api/public/projects/:slug/events
POST /api/public/projects/:slug/leads
```

Implemented later:

```txt
POST /api/public/projects/:slug/concierge-requests
```

Current TASK-CODEX-0105 public API behavior:

```txt
GET /api/public/projects/:slug
- Resolves temporary local tenant context server-side.
- Validates slug format.
- Looks up PUBLISHED project by slug within tenant scope.
- Returns { project } or PROJECT_NOT_FOUND.

GET /api/public/projects/:slug/scene
- Resolves temporary local tenant context server-side.
- Validates slug format.
- Looks up PUBLISHED project by slug within tenant scope.
- Returns { scene } using WebGL Scene Payload or SCENE_NOT_FOUND.

GET /api/public/projects/:slug/units
- Resolves temporary local tenant context server-side.
- Validates slug format.
- Requires PUBLISHED project.
- Returns { units } with public unit summary fields only.
- Excludes HIDDEN units.

GET /api/public/projects/:slug/units/:unitId
- Resolves temporary local tenant context server-side.
- Validates slug and unitId.
- Requires PUBLISHED project.
- Returns { unit } with public unit fields, property summary, room summaries, gallery references, and hotspot references.
- Excludes HIDDEN units.
- Returns UNIT_NOT_FOUND when unit does not belong to the published project or is hidden.

GET /api/public/projects/:slug/galleries/:galleryId
- Resolves temporary local tenant context server-side.
- Validates slug and galleryId.
- Requires PUBLISHED project.
- Returns { gallery } with gallery items and public media asset fields/variants.
- Filters out gallery items whose MediaAsset.metadata.visibility is not "public".
- Returns GALLERY_NOT_FOUND when gallery does not belong to the published project.

GET /api/public/projects/:slug/media/:mediaId
- Resolves temporary local tenant context server-side.
- Validates slug and mediaId.
- Requires PUBLISHED project.
- Does not accept tenantId, storageKey, or local file path from the client.
- Optional query: variant=safe_name.
- Serves only tenant-scoped MediaAsset rows linked to the published project or tenant-global media.
- Requires MediaAsset.metadata.visibility to be "public"; private or missing visibility returns MEDIA_NOT_FOUND.
- Variant reads require the variant to belong to the scoped parent MediaAsset.
- Variant reads inherit the parent MediaAsset visibility policy.
- MVP supports local storage proxy reads only.
- Successful response is raw bytes with Content-Type, Content-Length, Cache-Control, and X-Content-Type-Options headers.
- Error responses use the standard envelope and return PROJECT_NOT_FOUND, MEDIA_NOT_FOUND, VALIDATION_ERROR, or INTERNAL_ERROR.

POST /api/public/projects/:slug/events
- Resolves temporary local tenant context server-side.
- Requires the project slug to resolve to a PUBLISHED project.
- Requires application/json.
- Rejects bodies over 8 KiB.
- Applies basic honeypot field rejection and in-memory local rate limit.
- Validates eventType, anonymousId, payload, hotspotId, roomId, and unitId.
- Creates or updates VisitorSession.
- Creates InteractionEvent only when referenced hotspot/room/unit belongs to the resolved tenant/project.
- Writes AuditLog entry for the created event.
- Does not enqueue AI jobs or send external messages.

POST /api/public/projects/:slug/leads
- Resolves temporary local tenant context server-side.
- Requires the project slug to resolve to a PUBLISHED project.
- Requires application/json.
- Rejects bodies over 16 KiB.
- Applies basic honeypot field rejection and in-memory local rate limit.
- Validates lead contact payload and consent/context fields.
- Requires email or phone.
- Creates Lead, LeadEvent, LeadInterest rows when interestedUnitIds are supplied, ConsentRecord rows when consent fields are supplied, and AuditLog.
- Does not enqueue real AI work and does not send WhatsApp.
```

## Dashboard APIs

```txt
GET    /api/dashboard/projects
GET    /api/dashboard/projects/:id
POST   /api/dashboard/projects
PATCH  /api/dashboard/projects/:id

GET    /api/dashboard/units
POST   /api/dashboard/units
PATCH  /api/dashboard/units/:id

GET    /api/dashboard/leads
PATCH  /api/dashboard/leads/:id/status

GET    /api/dashboard/scenes/:projectId
PATCH  /api/dashboard/scenes/:projectId

POST   /api/dashboard/hotspots
PATCH  /api/dashboard/hotspots/:id
DELETE /api/dashboard/hotspots/:id

POST   /api/dashboard/galleries
PATCH  /api/dashboard/galleries/:id
DELETE /api/dashboard/galleries/:id
POST   /api/dashboard/galleries/:id/items
PATCH  /api/dashboard/galleries/:id/items/:itemId
DELETE /api/dashboard/galleries/:id/items/:itemId
PATCH  /api/dashboard/galleries/:id/reorder

POST   /api/dashboard/media
PATCH  /api/dashboard/media/:id
GET    /api/dashboard/media/:id/file

GET    /api/dashboard/health/db
```

Implemented later:

```txt
GET    /api/dashboard/leads/:id

GET    /api/dashboard/hotspots
```

Current TASK-CODEX-0106/TASK-CODEX-0107/BACKLOG-CMS-013/BACKLOG-CMS-014/TASK-CODEX-0108/BACKLOG-RBAC-001/BACKLOG-ASSET-018/BACKLOG-ASSET-020 dashboard API behavior:

```txt
All dashboard routes require authenticated dashboard context.

Preferred auth:
- Authorization: Bearer <signed dashboard session JWT>
- Cookie: gpa_dashboard_session=<signed dashboard session JWT>

Signed session requirements:
- HS256 signed token.
- JWT header typ must be JWT.
- Payload typ must be dashboard_session.
- Payload includes sub=user id, email, sid=session id, iat, exp.
- Payload may include tenantSlug, but tenant selection still requires database membership validation.
- Production requires DASHBOARD_SESSION_SECRET from the runtime environment.
- Production rejects missing, short, local-default, placeholder, default-like, and weak session secrets.

Local MVP fallback:
- Non-production only.
- Header: x-gpa-dev-user-email must match an active seeded/local user.
- Optional header: x-gpa-dev-tenant-slug selects a tenant only after membership validation.
- NODE_ENV=production rejects requests without a signed session.

Do not send or trust tenant_id from the client.
All reads are tenant scoped and permission checked.

Dashboard CSRF:
- Unsafe dashboard mutation routes must use x-csrf-token.
- CSRF tokens are signed and bound to userId, tenantId, and sessionId when present.
- GET routes are unaffected.

GET /api/dashboard/projects
- Requires project:read.
- Returns { projects }.

GET /api/dashboard/projects/:id
- Requires project:read.
- Returns { project } or PROJECT_NOT_FOUND.

POST /api/dashboard/projects
- Requires project:write.
- Requires valid x-csrf-token.
- Does not accept tenantId from the client.
- Creates a Project in the authenticated tenant scope.
- Supported fields: name, slug, status, shortDescription, longDescription, locationName, city, country, currency, brandName.
- Writes AuditLog in the same transaction.
- Returns { project }.

PATCH /api/dashboard/projects/:id
- Requires project:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Updates only the tenant-scoped project matching :id.
- Supported fields: name, slug, status, shortDescription, longDescription, locationName, city, country, currency, brandName.
- Writes AuditLog in the same transaction.
- Returns { project } or PROJECT_NOT_FOUND.

GET /api/dashboard/units
- Requires unit:read.
- Returns { units }.
- Optional query: projectId=uuid.

POST /api/dashboard/units
- Requires unit:write.
- Requires valid x-csrf-token.
- Does not accept tenantId from the client.
- Requires projectId and propertyId to belong to the authenticated tenant; propertyId must belong to projectId.
- Supported fields: projectId, propertyId, code, name, description, status, bedrooms, bathrooms, floor, building, areaSqm, priceAmount, currency, statusReason, priceReason.
- Creates Unit, UnitStatusHistory, optional UnitPriceHistory, and AuditLog in the same transaction.
- Returns { unit }, PROJECT_NOT_FOUND, or VALIDATION_ERROR.

PATCH /api/dashboard/units/:id
- Requires unit:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Updates only the tenant-scoped unit matching :id.
- Supported fields: code, name, description, status, bedrooms, bathrooms, floor, building, areaSqm, priceAmount, currency, statusReason, priceReason.
- Creates UnitStatusHistory and/or UnitPriceHistory when status or price changes.
- Writes AuditLog in the same transaction.
- Returns { unit } or UNIT_NOT_FOUND.

GET /api/dashboard/leads
- Requires lead:read.
- Returns { leads }.

PATCH /api/dashboard/leads/:id/status
- Requires lead:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Updates only the tenant-scoped lead matching :id.
- Supported fields: status, reason.
- Creates LeadStatusHistory, LeadEvent, and AuditLog in the same transaction.
- Returns { lead }, LEAD_NOT_FOUND, or VALIDATION_ERROR when the status is unchanged.

GET /api/dashboard/scenes/:projectId
- Requires scene:read.
- Returns { scene } or SCENE_NOT_FOUND.

PATCH /api/dashboard/scenes/:projectId
- Requires scene:write.
- Requires valid x-csrf-token.
- Validates projectId as UUID.
- Updates only the tenant-scoped SceneConfig for the authenticated tenant/project.
- Supported fields: name, style, status, config.
- config must be a JSON object and is treated as a full replacement for SceneConfig.config.
- Increments currentVersion by 1.
- Creates SceneConfigVersion snapshot and AuditLog in the same transaction.
- Returns the updated scene payload or SCENE_NOT_FOUND.

POST /api/dashboard/hotspots
- Requires scene:write.
- Requires valid x-csrf-token.
- Does not accept tenantId from the client.
- Requires projectId and optional sceneConfigId to resolve within authenticated tenant scope.
- Optional roomId, unitId, and galleryId must belong to the same authenticated tenant/project.
- Supported fields: projectId, sceneConfigId, roomId, unitId, galleryId, label, kind, position, payload, sortOrder, isActive.
- position must be a JSON object or array.
- payload must be a JSON object when provided.
- Creates SceneHotspot and AuditLog in the same transaction.
- Returns { hotspot }.

PATCH /api/dashboard/hotspots/:id
- Requires scene:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Updates only the tenant-scoped hotspot matching :id.
- Optional sceneConfigId, roomId, unitId, and galleryId must stay within the existing hotspot project.
- Supported fields: sceneConfigId, roomId, unitId, galleryId, label, kind, position, payload, sortOrder, isActive.
- Writes AuditLog in the same transaction.
- Returns { hotspot } or HOTSPOT_NOT_FOUND.

DELETE /api/dashboard/hotspots/:id
- Requires scene:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Performs safe soft delete by setting isActive=false.
- Writes AuditLog with action DELETE in the same transaction.
- Returns { hotspot, deleted: true } or HOTSPOT_NOT_FOUND.

POST /api/dashboard/galleries
- Requires gallery:write.
- Requires valid x-csrf-token.
- Does not accept tenantId from the client.
- Requires projectId to belong to the authenticated tenant.
- Supported fields: projectId, title, slug, description.
- Creates Gallery and AuditLog in the same transaction.
- Returns { gallery }, PROJECT_NOT_FOUND, or VALIDATION_ERROR.

PATCH /api/dashboard/galleries/:id
- Requires gallery:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Updates only the tenant-scoped gallery matching :id.
- Supported fields: title, slug, description.
- Writes AuditLog in the same transaction.
- Returns { gallery } or GALLERY_NOT_FOUND.

DELETE /api/dashboard/galleries/:id
- Requires gallery:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Deletes only the tenant-scoped gallery matching :id.
- Refuses deletion while any SceneHotspot references the gallery.
- Deletes gallery_items before deleting an unreferenced gallery.
- Does not delete MediaAsset records.
- Writes AuditLog with action DELETE in the same transaction.
- Returns { gallery, deleted: true }, GALLERY_NOT_FOUND, or VALIDATION_ERROR.

POST /api/dashboard/galleries/:id/items
- Requires gallery:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Requires the gallery to belong to the authenticated tenant.
- Requires mediaAssetId to belong to the authenticated tenant and either the gallery project or tenant-global media scope.
- Supported fields: mediaAssetId, title, caption, sortOrder.
- Creates GalleryItem and AuditLog in the same transaction.
- Returns { item }, GALLERY_NOT_FOUND, MEDIA_NOT_FOUND, or VALIDATION_ERROR.

PATCH /api/dashboard/galleries/:id/items/:itemId
- Requires gallery:write.
- Requires valid x-csrf-token.
- Validates id and itemId as UUIDs.
- Updates only tenant-scoped GalleryItem rows inside the tenant-scoped Gallery.
- Supported fields: title, caption, sortOrder.
- Writes AuditLog in the same transaction.
- Returns { item }, GALLERY_NOT_FOUND, GALLERY_ITEM_NOT_FOUND, or VALIDATION_ERROR.

DELETE /api/dashboard/galleries/:id/items/:itemId
- Requires gallery:write.
- Requires valid x-csrf-token.
- Validates id and itemId as UUIDs.
- Deletes only tenant-scoped GalleryItem rows inside the tenant-scoped Gallery.
- Does not delete MediaAsset records.
- Writes AuditLog with action DELETE in the same transaction.
- Returns { item, deleted: true }, GALLERY_NOT_FOUND, or GALLERY_ITEM_NOT_FOUND.

PATCH /api/dashboard/galleries/:id/reorder
- Requires gallery:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Request body uses itemIds as an ordered UUID array.
- All itemIds must belong to the tenant-scoped gallery and must not contain duplicates.
- Updates GalleryItem.sortOrder values in request order.
- Writes AuditLog in the same transaction.
- Returns { gallery }, GALLERY_NOT_FOUND, or VALIDATION_ERROR.

POST /api/dashboard/media
- Requires media:write.
- Requires valid x-csrf-token.
- Requires multipart/form-data.
- Does not accept tenantId from the client.
- Required field: file.
- Optional fields: projectId, title, altText, metadata.
- projectId may be omitted/null or must belong to the authenticated tenant.
- metadata must be a JSON object encoded as a string when provided.
- metadata.visibility is optional and must be "public" or "private" when provided.
- Uploaded media defaults to metadata.visibility="private" unless explicitly set to "public".
- Rejects request bodies or files over 10 MiB.
- Supported MIME types: image/jpeg, image/png, image/webp, image/avif, application/pdf, video/mp4, video/webm.
- Infers MediaAsset.type from MIME type and filename hints for floorplan, siteplan, and logo assets.
- Uses the configured storage adapter. MVP default is local storage under LOCAL_UPLOAD_ROOT with URLs based on LOCAL_UPLOAD_PUBLIC_BASE_URL.
- S3-compatible storage is represented by a disabled adapter seam only; no real credentials or provider network calls are implemented.
- Creates a tenant-scoped MediaAsset and writes AuditLog in the same transaction.
- If MediaAsset creation fails after a local storage write, the route attempts best-effort storage cleanup.
- Returns { media }, PROJECT_NOT_FOUND, PAYLOAD_TOO_LARGE, UNSUPPORTED_MEDIA_TYPE, BAD_REQUEST, or VALIDATION_ERROR.

PATCH /api/dashboard/media/:id
- Requires media:write.
- Requires valid x-csrf-token.
- Validates id as UUID.
- Updates only the tenant-scoped MediaAsset matching :id.
- Does not mutate storage provider, URL, or storageKey.
- Supported metadata fields: projectId, type, mimeType, title, altText, sizeBytes, metadata.
- projectId may be null or must belong to the authenticated tenant.
- metadata must be a JSON object when provided.
- metadata.visibility is normalized to "private" when omitted and must be "public" or "private" when provided.
- Setting metadata.visibility="public" is required before an uploaded asset can be served by public gallery/media APIs.
- Writes AuditLog in the same transaction.
- Returns { media }, MEDIA_NOT_FOUND, PROJECT_NOT_FOUND, or VALIDATION_ERROR.

GET /api/dashboard/media/:id/file
- Requires project:read.
- Validates id as UUID.
- Does not accept tenantId, storageKey, or local file path from the client.
- Optional query: variant=safe_name.
- Serves only tenant-scoped MediaAsset rows or tenant-scoped MediaAssetVariant rows for the authenticated tenant.
- MVP supports local storage proxy reads only.
- Successful response is raw bytes with Content-Type, Content-Length, Cache-Control, and X-Content-Type-Options headers.
- Error responses use the standard envelope and return MEDIA_NOT_FOUND, VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, or INTERNAL_ERROR.

GET /api/dashboard/health/db
- Requires authenticated tenant membership.
- Returns { database: "ok", tenantSlug } when tenant resolution and database access succeed.
```

## Dashboard Auth APIs

```txt
POST /api/dashboard/auth/session
```

Purpose:

```txt
Validate dashboard email/password credentials, resolve active tenant membership, issue a signed dashboard session, set an HttpOnly session cookie, and return a CSRF token for future unsafe dashboard methods.
```

Request:

```json
{
  "email": "admin@gpatheluxury.example",
  "password": "string",
  "tenantSlug": "gpa-the-luxury-demo"
}
```

Rules:

```txt
Content-Type must be application/json.
Payload limit is 8 KiB.
Local in-memory rate limit applies to repeated login attempts.
Local in-memory account lockout applies after repeated failed credentials.
When DASHBOARD_LOGIN_RATE_LIMIT_BACKEND=database, rate limit buckets are stored in login_rate_limit_buckets.
When DASHBOARD_ACCOUNT_LOCKOUT_BACKEND=database, account lockout state is stored in account_lockouts.
Login attempt outcomes are recorded in login_attempts for database-backed auth abuse controls.
Auth security records store normalized email hashes and client identifier hashes, not raw login emails or raw IP addresses.
email is normalized to lowercase.
tenantSlug is optional and only selects among active memberships.
client tenant_id is not accepted.
Invalid email, password, inactive user, missing password hash, or missing active tenant membership returns UNAUTHORIZED with a generic message.
Production requires DASHBOARD_SESSION_SECRET before a session can be issued.
Production rejects missing, short, local-default, placeholder, default-like, and weak session secrets.
Production requires DASHBOARD_LOGIN_RATE_LIMIT_BACKEND to be one of: redis, database, edge.
Production requires DASHBOARD_ACCOUNT_LOCKOUT_BACKEND to be one of: database, identity_provider, edge.
Missing or invalid production auth hardening configuration returns INTERNAL_ERROR before credential parsing/checking.
For app-owned durable enforcement, configure both production backend variables as database.
redis, edge, and identity_provider values are declarations for externally enforced deployments.
```

Success response data:

```json
{
  "user": {
    "email": "admin@gpatheluxury.example",
    "name": "Admin Demo"
  },
  "tenant": {
    "slug": "gpa-the-luxury-demo",
    "name": "Gpa The Luxury Demo"
  },
  "role": {
    "slug": "owner",
    "name": "Owner"
  },
  "permissions": ["project:read"],
  "session": {
    "tokenType": "Bearer",
    "accessToken": "signed dashboard session token",
    "csrfToken": "signed csrf token",
    "issuedAt": "ISO-8601 datetime",
    "expiresAt": "ISO-8601 datetime",
    "expiresInSeconds": 28800
  }
}
```

Cookie behavior:

```txt
Sets gpa_dashboard_session as HttpOnly, SameSite=Lax, Path=/.
Cookie Secure=true in NODE_ENV=production.
```

Local demo credentials after running `npm run prisma:seed`:

```txt
admin@gpatheluxury.example / DemoAdmin123!
sales@gpatheluxury.example / DemoSales123!
```

## Worker APIs / Internal Jobs

Prefer direct queue producers over public HTTP.

```txt
lead.scoring
lead.summary
message.whatsapp.outbound
asset.optimize
recommendation.generate
```

## WebGL Scene Payload

```json
{
  "scene": {
    "id": "uuid",
    "style": "blueprint_neon",
    "camera": {},
    "lighting": {},
    "postprocessing": {},
    "performanceBudget": {}
  },
  "objects": [],
  "hotspots": [],
  "cameraPaths": []
}
```

## Lead Create Payload

```json
{
  "name": "string",
  "email": "string|null",
  "phone": "string|null",
  "message": "string|null",
  "consents": {
    "marketingWhatsapp": true,
    "aiProcessing": true,
    "personalization": true
  },
  "context": {
    "visitorSessionId": "uuid",
    "interestedUnitIds": [],
    "lastHotspotId": "uuid|null"
  }
}
```

Public POST abuse-guard notes:

```txt
TASK-CODEX-0105 uses a local in-memory rate limiter for MVP development.
Production must replace this with Redis, durable storage, or edge-provider rate limiting.
Supported honeypot fields: website, companyWebsite, _gotcha.
```

## API Change Rule

If any API field changes, update:

```txt
.context/API_CONTRACT.md
.context/CURRENT_STATE.md
.context/CHANGELOG_AI.md
```
