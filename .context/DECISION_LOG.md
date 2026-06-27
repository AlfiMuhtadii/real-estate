# DECISION_LOG.md

## Format

```txt
Date:
Decision:
Reason:
Impact:
Owner:
Status:
```

---

## 2026-06-26

Decision:
Use PostgreSQL-backed auth security tables for app-owned dashboard login rate limiting and account lockout enforcement.

Reason:
TASK-CODEX-0111 needed durable auth abuse controls after TASK-CODEX-0110 added fail-closed backend declarations. The current post-MVP stack already uses PostgreSQL and Prisma, while Redis/BullMQ and external identity-provider enforcement are not implemented in this repository. Adding focused identity/security tables gives production a durable path without adding packages, secrets, Redis credentials, or UI changes.

Impact:
- `DASHBOARD_LOGIN_RATE_LIMIT_BACKEND=database` uses `login_rate_limit_buckets`.
- `DASHBOARD_ACCOUNT_LOCKOUT_BACKEND=database` uses `account_lockouts`.
- `login_attempts` records success, failed credential, rate-limited, and locked outcomes.
- Raw IP addresses and raw login email values are not stored in auth security tables; request correlation uses hashed client identifiers and account correlation uses normalized email hashes.
- `redis`, `edge`, and `identity_provider` backend values remain explicit external-enforcement declarations and do not add local provider clients.
- No package dependency, production secret, Redis client, external identity provider, MFA, worker, storage, AI, WhatsApp, or UI behavior is added.

Owner:
Codex

Status:
Accepted

---

## 2026-06-23

Decision:
Represent MVP media visibility with `MediaAsset.metadata.visibility` using allowed values `public` and `private`, without adding a Prisma schema column in BACKLOG-ASSET-022.

Reason:
The existing schema already has JSON metadata on MediaAsset and the task is a policy enforcement backlog, not a schema migration. Using metadata lets the platform enforce default-private dashboard uploads, explicit-public showroom serving, and public gallery filtering without introducing a migration or blocking the existing local demo. A dedicated column can still be introduced later if reporting, indexes, or admin workflows require it.

Impact:
- Dashboard media uploads default to `metadata.visibility=private`.
- Dashboard media metadata replacement validates visibility and defaults missing visibility to private.
- Public media proxy reads and public gallery serialization require explicit `metadata.visibility=public`.
- Seeded demo MediaAsset rows are marked public for local showroom continuity after reseed.
- Existing uploaded rows without visibility metadata are treated as private until patched or reseeded.

Owner:
Codex

Status:
Accepted

---

## 2026-06-23

Decision:
Define and enforce a branch protection policy on the `main` branch:
1. Require the `verify` GitHub Actions job (Typecheck · Unit tests · Build) to pass before merging pull requests.
2. Keep the `e2e` (E2E & Integration Tests) job optional/manual (not required for merging) unless the pull request contains the `run-e2e` label.

Reason:
The `verify` job runs quickly (~1-2 minutes) and does not require any live services or databases, making it an excellent fast feedback gate. The `e2e` job requires spinning up a PostgreSQL database service and running Playwright E2E browser tests, which takes significantly longer and consumes more CI minutes. Making `e2e` optional/manual by default (and only triggered when `run-e2e` label is present or manually via `workflow_dispatch` or on pushes to `main`) optimizes CI usage and keeps PR cycles fast, while still allowing developers to run E2E verifications when making complex frontend or database schema changes.

Impact:
- GitHub repository branch protection settings for the `main` branch must have "Require status checks to pass before merging" enabled, with `Typecheck · Unit tests · Build` (the `verify` job) added to the required status checks list.
- The `E2E & Integration Tests` (the `e2e` job) must NOT be added to the required status checks list, allowing it to remain optional.
- Developers can trigger a full E2E run on their PRs by adding the `run-e2e` label to the pull request.

Owner:
Antigravity

Status:
Accepted

---

## 2026-06-22

Decision:
Use Redis/BullMQ as the production worker scheduling and dispatch layer, while PostgreSQL remains the durable source of truth for business state and job/message status.

Reason:
BACKLOG-WORKER-003 requires a production orchestration plan without adding code, dependencies, credentials, or production provider behavior. The current MVP already stores durable AI jobs, outbound messages, media assets, statuses, attempts, and errors in PostgreSQL. Keeping PostgreSQL canonical avoids losing business state if Redis jobs expire or are repaired, while BullMQ provides production-grade delayed jobs, retries, concurrency controls, and dead-letter routing.

Impact:
- Future production workers should run as separate worker processes from the Next.js web/API service.
- BullMQ job IDs must be deterministic and derived from durable DB ids or deduplication keys.
- API requests write durable DB rows before queue dispatch.
- A future reconciler should repair missing BullMQ jobs from QUEUED DB rows.
- Every queue should have a corresponding DLQ with redacted metadata only.
- Prisma-backed local/manual workers remain the MVP fallback through a future QUEUE_DRIVER configuration.
- No Redis URL, BullMQ dependency, queue code, schema migration, real AI provider call, or real WhatsApp send is added by this planning task.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use server-side local media proxy routes for MVP media serving, with raw-byte success responses and standard envelope errors.

Reason:
BACKLOG-ASSET-020 requires secure local media serving without exposing local filesystem paths or trusting client-provided storage keys. File bytes cannot be wrapped in the JSON API envelope without corrupting image/video/document responses, so successful media proxy reads use raw bytes while every error path continues to use the shared response envelope and stable error codes.

Impact:
- `GET /api/dashboard/media/:id/file` serves authenticated tenant-scoped dashboard media through project:read.
- `GET /api/public/projects/:slug/media/:mediaId` serves only media scoped to a PUBLISHED project or tenant-global media scope.
- Optional variant reads are resolved through MediaAssetVariant rows and scoped parent MediaAsset records.
- Clients never provide tenantId, storageKey, LOCAL_UPLOAD_ROOT, or filesystem paths.
- S3-compatible serving, signed expiring URLs, and range requests remain future work.
- Per-asset private/public visibility was later implemented in BACKLOG-ASSET-022.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use dependency-free local worker observability helpers for MVP counters, structured logs, and failed-job reporting.

Reason:
BACKLOG-WORKER-002 needs worker run visibility without adding production telemetry providers, credentials, queue infrastructure, or schema changes. The existing Prisma-backed MVP workers can return deterministic local summaries, and failed-job reports can be generated from existing AIJob and OutboundMessage status fields while avoiding private payload selection.

Impact:
- `src/server/observability/worker-observability.ts` provides counter aggregation, structured log entry creation, metadata redaction, and failed-job reporting.
- `runMvpWorkersOnce` returns legacy summary fields plus total counters, per-queue counters, and a structured completion log entry.
- Failed AI reports do not select input/output payloads.
- Failed outbound reports do not select payload, recipient, or body.
- External logging providers, metrics exporters, durable queue metric tables, dashboards, and Redis/BullMQ dead-letter reporting remain future work.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use a dependency-free local copy-placeholder asset optimizer for BACKLOG-ASSET-019, while preserving the MediaAssetVariant contract for future real image resizing/transcoding.

Reason:
BACKLOG-ASSET-019 requires a safe local/manual worker foundation, idempotency, failure reporting, tenant scoping, and variant records, but package/dependency changes and production orchestration are outside the task scope. The current schema already supports MediaAssetVariant rows. A local copy-placeholder optimizer lets the platform exercise the worker contract and DB lifecycle without cloud processing, external services, real S3 credentials, or a half-integrated image library.

Impact:
- `asset.optimize` is added to the local worker queue contract.
- `src/server/assets/asset-optimizer.ts` creates missing variant records for uploaded local images.
- The optimizer copies source bytes into deterministic variant storage keys and records mode=local_copy_placeholder.
- Original MediaAsset storage fields and binary are not mutated.
- Real WebP conversion, thumbnail resizing, blur placeholder generation, Redis/BullMQ orchestration, and production observability remain future work.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use a local-first storage adapter for MVP dashboard media uploads, with an S3-compatible adapter seam that is disabled and credential-free.

Reason:
BACKLOG-ASSET-018 needs uploaded MediaAsset creation and a future-proof provider boundary without introducing production storage credentials, network calls, or a half-configured external provider. The existing schema already supports LOCAL and S3_COMPATIBLE providers, so an adapter layer can store local development uploads now and preserve the S3-compatible contract for a later provider implementation.

Impact:
- `POST /api/dashboard/media` stores validated uploads through `src/lib/storage/**`.
- Local uploads default to `LOCAL_UPLOAD_ROOT=.local/uploads` and URL construction from `LOCAL_UPLOAD_PUBLIC_BASE_URL`.
- S3-compatible uploads are represented by a disabled adapter that performs no provider network calls.
- No production secrets or real S3 credentials are committed.
- Asset optimization and binary serving remain future work.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use granular `gallery:write` and `media:write` permissions for dashboard gallery/media CMS mutation APIs instead of broad `project:write`.

Reason:
BACKLOG-RBAC-001 replaces the TASK-CODEX-0108 MVP shortcut with domain-specific RBAC. Gallery and media CMS operations are project-adjacent but have distinct operational risk, especially once upload/storage and media lifecycle features arrive. Granular permissions let tenant roles authorize gallery and media workflows without granting broad project mutation rights.

Impact:
- Gallery create/update/delete, gallery item attach/update/delete, and gallery reorder routes require `gallery:write`.
- Media metadata update requires `media:write`.
- Seed data includes `gallery:write` and `media:write`.
- Owner, admin, and marketing_manager roles receive the new permissions.
- The existing auth, CSRF, tenant scoping, validation, and AuditLog behavior remains unchanged.
- The earlier TASK-CODEX-0108 decision to use `project:write` for this surface is superseded for route authorization; its conservative media retention decision remains valid.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use a dependency-free Prisma-backed MVP worker foundation for lead AI jobs and outbound messages, while keeping Redis/BullMQ as the production queue target.

Reason:
TASK-CODEX-0401 needed worker foundations for lead scoring, lead summary, outbound message processing, idempotency, and retry handling without adding production infrastructure, external providers, secrets, or real WhatsApp/AI behavior. The schema already includes durable `ai_jobs` and `outbound_messages` tables, so the MVP can safely process queued records through dummy adapters and leave a clear seam for Redis/BullMQ orchestration later.

Impact:
- `src/server/jobs/**` provides queue names, idempotency keys, and lead AI job enqueue helpers.
- `src/server/workers/**` processes queued dummy AI and outbound message records with retry and consent gates.
- Dummy provider/integration code makes no network calls and sends no real messages.
- Production still needs Redis/BullMQ or an equivalent durable worker runtime, scheduling, observability, and provider-specific guardrails before real AI or messaging is enabled.

Owner:
Codex

Status:
Accepted

---

## 2026-06-22

Decision:
Use `project:write` for the MVP dashboard media/gallery mutation API surface, and retain media assets while allowing gallery and gallery-item reference mutations only.

Reason:
TASK-CODEX-0108 needed protected gallery/media CMS mutations without changing schema or seed RBAC data. The current seeded permission set has broad MVP keys but no granular `media:write` or `gallery:write`. Gallery and media records are part of Project CMS, so `project:write` is the least disruptive existing permission. The schema also has no soft-delete fields on `galleries`, `gallery_items`, or `media_assets`, so media binary lifecycle must remain conservative.

Impact:
- Gallery/media mutation routes require dashboard auth, `project:write`, CSRF, tenant scoping, and AuditLog.
- `PATCH /api/dashboard/media/:id` updates metadata only; it does not change upload/storage provider behavior.
- GalleryItem delete detaches a media asset from a gallery but does not delete the MediaAsset.
- Gallery delete is blocked while SceneHotspot references the gallery; unreferenced gallery deletion removes its GalleryItem rows and then the Gallery.
- Future enterprise RBAC should add granular `media:write` and `gallery:write` permissions before broad production rollout.

Owner:
Codex

Status:
Accepted

---

## 2026-06-21

Decision:
Use soft delete for dashboard hotspot deletion by setting `SceneHotspot.isActive=false` instead of physically deleting the row.

Reason:
BACKLOG-CMS-014 added protected hotspot delete behavior, but hotspots can be referenced by historical interaction events and analytics. A physical delete risks breaking history and auditability, while soft delete removes the hotspot from active scene usage without losing referential context.

Impact:
- `DELETE /api/dashboard/hotspots/:id` performs a tenant-scoped soft delete.
- The route still writes an `AuditLog` row with delete intent in the same Prisma transaction.
- Future public/dashboard hotspot reads should continue filtering inactive hotspots unless explicitly showing archived records.
- A future archival/purge policy can be added separately if compliance retention requirements demand physical deletion.

Owner:
Codex

Status:
Accepted

---

## 2026-06-21

Decision:
Use dependency-free Node.js scrypt password hashes in the existing `users.password_hash` field for the MVP dashboard login/session issuance route.

Reason:
BACKLOG-AUTH-009 needed a real local dashboard login route without adding an external auth provider, new dependency, production secret, or schema migration. The schema already includes `users.password_hash`, so scrypt hashes provide a stronger local credential foundation than the previous dev header while preserving the current modular monolith and Prisma schema.

Impact:
- `POST /api/dashboard/auth/session` validates email/password against `users.password_hash`.
- Demo users are seeded with safe local-only passwords (`DemoAdmin123!`, `DemoSales123!`) and deterministic scrypt hashes.
- Successful login still validates active user, active tenant membership, active tenant, and RBAC rows before issuing a signed dashboard session.
- Production still needs `DASHBOARD_SESSION_SECRET`, dashboard UI migration, durable rate limiting, and MFA/account-lockout policy before public exposure.

Owner:
Codex

Status:
Accepted

---

## 2026-06-21

Decision:
Use a dependency-free signed dashboard session token foundation based on HS256-style HMAC-SHA256 tokens, plus signed CSRF tokens bound to dashboard user, tenant, and session context.

Reason:
TASK-CODEX-0106 needed production-safe dashboard authentication foundations without introducing a new auth provider, adding secrets to the repository, or changing the schema. The current application already has users, tenant memberships, roles, and permissions, so a signed bearer/cookie token can identify the user while Prisma still validates active user, active tenant membership, and RBAC permission rows on every dashboard request.

Impact:
- `src/lib/auth/session.ts` creates/verifies signed dashboard session tokens with `typ=dashboard_session`.
- `src/lib/auth/dashboard-auth.ts` now prefers signed bearer/cookie sessions and allows the `x-gpa-dev-user-email` adapter only outside `NODE_ENV=production`.
- `src/lib/auth/csrf.ts` creates/verifies signed CSRF tokens for future dashboard mutation routes.
- Production must inject `DASHBOARD_SESSION_SECRET`; no production secret or `.env` value was committed.
- A real login/session issuance flow is still required before exposing dashboard UI beyond local MVP use.

Owner:
Codex

Status:
Accepted

---

## 2026-06-21

Decision:
Render public/house.fbx as a Blueprint Neon wireframe at runtime using Three.js
FBXLoader (from the existing `three` package), behind a `useModelHouse` flag that
falls back to the procedural building. Do NOT add a new dependency; keep the FBX as
the source asset but recommend a glTF 2.0 (.glb) + Draco/meshopt pipeline for
production.

Reason:
TASK-CLAUDE-0203 supplied a real model at public/house.fbx and required loading it
via FBXLoader from three/examples/jsm. FBXLoader (with fflate/NURBS) already ships
inside `three`, so no dependency or approval was needed. The file is ~56 MB with
embedded textures we discard; loading it directly is acceptable for the MVP but is
too heavy for production, so the asset-cleanup path is recorded rather than acted on
(asset authoring is out of this frontend task's scope).

Impact:
- New FBX renderer under src/components/scene/webgl/** (NeonModelHouse, ModelLoading,
  ModelErrorBoundary, houseModelConfig); SceneContents switches on `useModelHouse`.
- Raw FBX materials/textures and baked lights are discarded/disabled; only a dark
  surface + memoized EdgesGeometry neon lines are rendered.
- No backend/schema/API/dependency changes. Scene adapter/store/client untouched.
- Follow-up: produce a decimated, Draco-compressed .glb and switch to
  GLTFLoader/useGLTF; re-audit against the performance budget.

Owner:
Claude (R3F/WebGL), per TASK-CLAUDE-0203.

Status:
Accepted

---

## 2026-06-21

Decision:
Use a temporary local MVP dashboard auth adapter based on `x-gpa-dev-user-email`, backed by database tenant membership and RBAC permission rows.

Reason:
The schema currently has users, tenant memberships, roles, permissions, and role permissions, but no session table, password-login flow, external auth provider, or signing secret. TASK-CODEX-0104 needed dashboard routes to fail closed and enforce RBAC without adding secrets, schema changes, or a new auth dependency.

Impact:
Dashboard APIs now require an active local user email header, resolve tenant membership server-side, and enforce read permissions from the database. This is not production auth and must be replaced with signed session/JWT auth before production exposure. Public APIs now require PUBLISHED projects, and the demo seed publishes the showroom project so local public showroom still works.

Owner:
Codex

Status:
Accepted

---

## 2026-06-21

Decision:
Adopt React Three Fiber + Three.js (three 0.184, @react-three/fiber 9,
@react-three/drei 10, @react-three/postprocessing 3, gsap 3) as the showroom WebGL
runtime, replacing the temporary dependency-free BlueprintRenderer. Also add
@types/three as a devDependency.

Reason:
TASK-CLAUDE-0202 explicitly approved adding these WebGL dependencies and modifying
package.json/package-lock.json. The temporary renderer was a stopgap created in
TASK-CLAUDE-0201 only because dependency changes were out of that task's scope.
three 0.184 ships no bundled TypeScript types, so @types/three (the type companion
for the already-approved `three` dep) is required for the project to typecheck.

Impact:
- Real R3F renderer lives in src/components/scene/webgl/**; loaded via
  next/dynamic({ssr:false}) so three.js is excluded from SSR and code-split out of
  First Load JS.
- The scene API client, adapter (contract boundary), store, overlays, and the
  no-WebGL static fallback are unchanged.
- node_modules grew by ~66 packages; npm still reports the pre-existing 2 moderate
  vulnerabilities (not introduced by this change; not auto-fixed to avoid breaking
  changes).

Owner:
Claude (R3F/WebGL), scope approved by Human via TASK-CLAUDE-0202.

Status:
Accepted

---

## 2026-06-20

Decision:
Use a context-first multi-AI workflow.

Reason:
Codex, Claude, and Antigravity/Agy will work on different domains. Without shared docs, schema/API/scene contracts will drift.

Impact:
All AI agents must read `.context/` before coding and update docs after finishing tasks.

Owner:
Human

Status:
Accepted

---

## 2026-06-20

Decision:
Use Docker Compose for the local PostgreSQL development database.

Reason:
The project did not have an existing local PostgreSQL strategy, and TASK-CODEX-0102A required applying the generated migration and seed to a live local database. Docker Compose gives the project a repeatable local database with a persistent volume and safe development credentials.

Impact:
`docker-compose.yml` now defines a `postgres` service using database `enterprise_real_estate`, user `postgres`, local-only password `postgres`, and persistent volume `postgres-data`. `.env.example` uses the requested safe local placeholder on `localhost:5432`. This machine already has another PostgreSQL process on host port 5432, so Docker also publishes port 55432 and verification commands used `127.0.0.1:55432`.

Owner:
Codex

Status:
Accepted

---

## 2026-06-20

Decision:
Use a tenant-scoped repository/service layer with a clearly marked temporary local MVP tenant resolver for TASK-CODEX-0103 API skeletons.

Reason:
The platform needs API foundations before real auth/RBAC middleware exists, but API routes must still avoid trusting client-provided tenant IDs. Resolving the seeded demo tenant server-side keeps local development moving while preserving the tenant-scoping discipline.

Impact:
All implemented public and dashboard API routes call tenant-scoped services. The temporary resolver must be replaced by real auth/tenant middleware before production exposure. Dashboard APIs remain read-only skeletons until RBAC route guards are implemented.

Owner:
Codex

Status:
Accepted

---

## 2026-06-20

Decision:
Use small manual validation helpers for TASK-CODEX-0103 request payloads instead of adding Zod or another validation dependency.

Reason:
The current API skeleton payloads are narrow and the task did not require a validation framework. Manual helpers avoid adding dependency weight while still enforcing stable error codes and payload shape checks.

Impact:
No new validation dependency was added. If API payload complexity grows, introduce a schema validation library through a recorded decision and update route tests at the same time.

Owner:
Codex

Status:
Accepted

---

## 2026-06-20

Decision:
Product positioning is "Luxury Real Estate Sales Operating System."

Reason:
The product must be more than an interactive showroom. It must support sales intelligence, AI concierge, CRM, governance, and enterprise operations.

Impact:
All features must support sales value, luxury experience, or enterprise governance.

Owner:
Human

Status:
Accepted

---

## 2026-06-20

Decision:
Initialize TASK-CODEX-0101 as a root-level Next.js App Router project instead of creating `apps/web` immediately.

Reason:
The task board for TASK-CODEX-0101 scopes the foundation to root project files, `src/**`, and `prisma/**`. A root app keeps the first MVP foundation simple while still allowing a later workspace split if the project grows.

Impact:
The initial app runs from the repository root with `npm run dev`, `npm run build`, `npm run typecheck`, and `npm run test`. Future workspace migration should be recorded before moving files.

Owner:
Codex

Status:
Accepted

---

## 2026-06-20

Decision:
Use Next.js 15.5.19, React 19.2.7, Prisma 6.19.3, Tailwind CSS 3.4.19, TypeScript 5.9.3, and Vitest 4.1.9 for the initial foundation.

Reason:
These versions install cleanly on the local Node.js 22 runtime and support the required Next.js, strict TypeScript, Tailwind, Prisma/PostgreSQL, and test workflow. Tailwind CSS is held on v3 for the stable config/PostCSS setup used in this project foundation.

Impact:
Dependency changes are captured in `package.json` and `package-lock.json`. npm currently reports 2 moderate vulnerabilities; avoid broad automatic audit fixes until their impact is reviewed.

Owner:
Codex

Status:
Accepted
