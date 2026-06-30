# CURRENT_STATE.md

Last updated: 2026-06-26 (TASK-CODEX-0111 / BACKLOG-AUTH-011)

## Current Phase

```txt
Phase 1 - Backend Foundation + interactive R3F showroom
```

## Current Status

```txt
TASK-CODEX-0111 / BACKLOG-AUTH-011 complete.
Durable auth rate limit and account lockout backend:
- Added Prisma schema and migration for login_rate_limit_buckets, account_lockouts, and login_attempts.
- DASHBOARD_LOGIN_RATE_LIMIT_BACKEND=database now persists dashboard login request buckets in PostgreSQL.
- DASHBOARD_ACCOUNT_LOCKOUT_BACKEND=database now persists account failure counts and locked_until state in PostgreSQL.
- Login attempt outcomes are recorded for success, failed credentials, rate-limited requests, and locked accounts.
- Auth security records store normalized email hashes and client identifier hashes, not raw login emails or raw IP addresses.
- Production external backend declarations for redis, edge, and identity_provider remain explicit external-enforcement modes.
- No package changes, production secrets, UI changes, worker changes, storage changes, AI, or WhatsApp behavior added.
Validation: Prisma validate and migrate dev passed; typecheck clean; Vitest unit/integration suite passed (35 files / 136 tests); seed verification passed; build clean; dashboard Playwright passed (24/24).

TASK-CODEX-0110 / BACKLOG-AUTH-010 complete.
Production auth hardening for v2.2.0:
- Added production dashboard auth config validation.
- Production rejects missing, short, local-default, placeholder, or weak DASHBOARD_SESSION_SECRET values.
- Production dashboard login fails closed unless durable/external login rate-limit and account-lockout backends are declared.
- Added a login rate-limit abstraction with local in-memory defense-in-depth and production backend validation seam.
- Added an account lockout policy foundation with local in-memory lockout after repeated failed credentials and production backend validation seam.
- Confirmed dev-header dashboard auth remains impossible when NODE_ENV=production.
- Preserved local demo credentials, signed session issuance, and CSRF token behavior.
- No schema changes, package changes, UI changes, worker changes, storage changes, AI, or WhatsApp behavior added.
Validation: typecheck clean; Vitest unit/integration suite passed (33 files / 133 tests); build clean; dashboard Playwright passed (24/24).

TASK-CLAUDE-0210 complete.
Public showroom final demo polish & visual QA pass:
- LoadingState: Added teal radial ambient glow background (matching StaticFallback atmosphere) +
  motion-safe:animate-fade-in on inner content block.
- ErrorState: Added gold radial ambient glow background + motion-safe:animate-fade-in on content.
- OverlayShell: Replaced bordered "Close" text chip with quiet ✕ icon button (text-brand-ivory/35,
  hover:text-brand-ivory/80, motion-safe:transition-colors). aria-label="Close" preserved.
- LeadFormOverlay: Added accent-brand-gold h-4 w-4 to consent checkbox (branded native colour).
- showroom.spec.ts: Updated close button locator to button[aria-label='Close'] to match ✕ change.
All required checks passed: no aria-hidden on Canvas, no backend changes, no new features.
Validation: typecheck clean, 33 files / 129 tests pass, build clean.

TASK-AGY-0314 complete.
- Replaced the generic starter/foundation homepage at `/` with a polished, luxury-themed Local MVP Demo Hub.
- Implemented responsive design cards and call-to-actions for all core MVP flows: WebGL Showroom, Dashboard Login, Operations Overview, Projects & Media CMS, Scene Builder Lite, and Lead CRM Board.
- Added a conditional dev-only developer credentials quick guide for easier local developer testing.
- Created `tests/e2e/homepage.spec.ts` smoke test to assert rendering and links.
- Resolved race conditions in `tests/e2e/demo-walkthrough.spec.ts` caused by React state timeouts on success alerts by waiting for toasts to unmount completely.
- Fixed a timing and click bubbling issue in `tests/e2e/showroom.spec.ts` under prefers-reduced-motion by awaiting the event log payload and using dispatchEvent click triggers to bypass WebGL canvas pointer interception.
- Verified all typechecks, unit/integration tests (129/129 passed), and the entire E2E test suite (43/43 passed) run successfully.

TASK-AGY-0313 complete.
- Fixed the ESM/CJS import syntax errors in GitHub Actions CI runs.
- Replaced dynamic imports of `../../src/lib/db/prisma` with top-level imports of `PrismaClient` from `@prisma/client` inside `tests/e2e/dashboard.spec.ts` and `tests/e2e/demo-walkthrough.spec.ts`.
- Integrated `afterAll` hooks to disconnect the Prisma client and prevent resource leaks.
- Updated the PostgreSQL container health check command in `.github/workflows/ci.yml` to specify database and user flags explicitly.
- Local typecheck, unit tests, and Playwright E2E tests pass cleanly.

TASK-AGY-0312 complete.
- Created DEMO_EVIDENCE_PACK.md artifact in the workspace.
- Provided a full mapping of automated walkthrough screenshots to their respective steps.
- Provided a sequential demo flow checklist spanning authentication, project/media CMS, scene coordinates, public WebGL showroom, and CRM lead board.
- Documented all local MVP stubs, mock providers, and known boundaries.
- Formulated a robust recovery fallback plan for local port collisions, CSRF tokens, and WebGL rendering failure contexts.
- Wrote guided presenter script talking points highlighting premium design aesthetics, multi-tenancy controls, and lead automation loops.

BACKLOG-CMS-020 complete.
- Added dashboard media visibility controls for public/private media assets.
- Integrated visibility selection into the asset metadata form and extended updateDashboardMedia to persist visibility to MediaAsset.metadata.visibility.
- Rendered explicit, visually stylized status badges ("Public" / "Private") on each media asset grid card item in the dashboard UI.
- Extended Playwright E2E tests to verify editing visibility and badge rendering.
- All typechecks, Vitest tests, Next.js build compilation, and Playwright E2E tests pass cleanly.

BACKLOG-QA-014 complete.
- Removed remaining `force: true` from the `demo-walkthrough` E2E test.
- Fixed the layout boundary of the available media assets list inside the gallery CMS drawer. Made the list scrollable (`max-h-[400px] overflow-y-auto`) on desktop/tablet viewports and fully expanded on mobile viewports (`sm:max-h-[400px] sm:overflow-y-auto`) to avoid scroll-in-scroll clipping.
- Verified that standard Playwright `click()` executes cleanly on narrow mobile viewports without pointer interception.

BACKLOG-ASSET-022 complete.
- Added per-asset public/private visibility policy for MediaAsset records.
- Visibility is stored in MediaAsset.metadata.visibility with allowed values public/private.
- Dashboard media uploads default to private visibility unless metadata explicitly sets public.
- Dashboard media metadata updates validate visibility and default missing visibility to private.
- Public media proxy reads require a published project and explicit media visibility=public.
- Public gallery detail filters out private media items before returning overlay JSON.
- Seeded demo media is marked visibility=public for local showroom continuity after reseed.
- Validation passed: typecheck, Vitest unit/integration suite (33 files / 129 tests), clean Next build after clearing stale .next cache, Prisma validate, seed, and seed verification.

ASK-AGY-0311 complete.
- Executed full release candidate verification.
- Ran all commanded local validations: typecheck, unit/integration tests, production build, seed count integrity, and Playwright E2E suites.
- Resolved layout issue causing mobile viewport pointer collisions on media attachment drawers.
- Generated the official `RELEASE_VERIFICATION_REPORT.md` verifying version specs, task board statuses, Playwright variables, and CI files.

RELEASE-LOCAL-001 complete.
- Performed the final Local MVP Release Freeze.
- Updated VERSION.md to v2.1.0-mvp, summarizing final CI, branch protection, E2E workflow, and QA milestones.
- Executed local compilation/validation tests (`npm run typecheck` and `npm run test`), ensuring all 124 unit/integration tests pass cleanly.
- Frozen repository state and validated database seed integrity.

BACKLOG-CI-013 complete.
- Defined and documented the branch protection policy for the `main` branch.
- Mandated that the fast, service-free `verify` job (Typecheck · Unit tests · Build) is required for pull request merges.
- Configured database-backed `e2e` tests to remain optional and manual unless the PR is tagged with a `run-e2e` label (or triggered on push/workflow_dispatch).
- Policy decisions registered in `.context/DECISION_LOG.md`.

BACKLOG-CI-012 complete.
- Updated .github/workflows/ci.yml: Added optional/parallel `e2e` job with a PostgreSQL service container on port 55432.
- Added database migration (`prisma migrate deploy`), seeding (`prisma:seed`), and seed verification (`prisma:verify-seed`).
- Integrated Playwright E2E test execution with caching of browsers/dependencies on port 3001.
- Configured E2E job to run on `workflow_dispatch`, pushes to `main`, or pull requests with `run-e2e` label.

BACKLOG-CI-011 complete.
- Created .github/workflows/ci.yml: GitHub Actions workflow (push + PR to main).
- Single job on ubuntu-latest / Node 20 LTS: prisma generate → typecheck → vitest run → next build.
- All stub env vars (DATABASE_URL, STORAGE_DRIVER, S3_* etc.) set from .env.example defaults;
  no live Docker, database, or secrets required.
- Playwright E2E tests explicitly excluded (require live PostgreSQL + Next.js dev server);
  documented as manual/local-only verification step.
- Inline YAML comments explain the DATABASE_URL stub contract, Prisma lazy-connect behaviour,
  and the absence of generateStaticParams (no SSG DB calls at build time).

TASK-AGY-0309 complete.
- Froze the local MVP demo release state.
- Resolved host PostgreSQL port conflict (with native host PostgreSQL) by removing host port 5432 mapping from docker-compose.yml.
- Successfully completed full E2E Playwright test execution (41 passed / 1 skipped) verifying the showroom walkthrough, login mechanics, Scene Config vector coordinate updates, Media CMS attachments, and leads board transitions.
- Created .context/LIMITATIONS_AND_CLAIMS.md mapping out capabilities, mock workers, local storage boundaries, and timing stubs.
- Declared project as fully Local MVP Acceptance Ready.

TASK-CLAUDE-0208 complete.
Final luxury polish across all showroom surfaces:
- tailwind.config.ts: Added "fade-in" (0.6s) and "fade-in-slow" (1s) animations + keyframe.
- LoadingState: animate-ping now correctly gated with motion-safe:; brand eyebrow added above
  spinner; loading text changed to "Materializing residence…" (aligns with E2E expectation).
- Showroom header: motion-safe:animate-fade-in entrance on scene load.
- Persistent CTA: motion-safe:animate-fade-in with 300ms delay (staggered after header).
- Showroom landing (/showroom): ambient gold radial glow + teal accent in background;
  content div uses motion-safe:animate-fade-in-slow; thin gold <hr> separator before CTA.
Validation: typecheck clean, 32 files / 124 tests pass, build clean.

TASK-CLAUDE-0207 complete.
Public showroom gallery overlay now correctly serves uploaded media through the secure
proxy and delivers a luxury image-viewing experience:
- URL rewriting: toPublicGalleryDetail now accepts projectSlug; uploaded media URLs
  (/uploads/local/...) are rewritten to /api/public/projects/{slug}/media/{mediaId}
  and variant URLs to ?variant={name}. Demo (/demo/...) and external (http/https)
  URLs pass through unchanged. Gallery route passes slug to the function.
- Gallery lightbox: clicking any image in the done state opens a full-width single-
  image view (LightboxImage) with Prev/Next navigation, image counter "N / M", and
  "← All photos" to return to grid. ArrowLeft/ArrowRight navigate; Escape closes
  lightbox (capture-phase listener intercepts Escape before OverlayShell's bubble-
  phase listener so the panel stays open). scrollIntoView on mount handles scrolled
  panel state. "Request a private viewing" CTA is hidden while lightbox is open.
- Captions: each grid image (now a <button>) shows its title/caption below.
Validation: typecheck, 32/124 tests, build all clean.

BACKLOG-CMS-019 complete.
- Replaced frontend usage of raw local upload paths (`/uploads/local/...`) inside the project details page (`src/app/dashboard/projects/[id]/page.tsx`) with secure media proxy calls pointing to `GET /api/dashboard/media/:id/file` for authenticated dashboard media previews and thumbnails.
- Exempted static seeded demo images (whose paths start with `/demo/`) from media proxy conversion to avoid `ENOENT` local storage errors during walkthrough verification.
- Fully verified via typecheck, unit tests, and Next.js builds.
- Verified cleanly through E2E tests under both desktop (chromium) and mobile (Pixel 5) viewports with zero console 404/500 errors on media upload or preview.

TASK-AGY-0308 complete.
- Executed the MVP walkthrough demo script (Phases 1-5) via browser-driven Playwright test automation (tests/e2e/demo-walkthrough.spec.ts).
- Tests passed cleanly under both Desktop Chromium and Mobile Pixel 5 viewports with zero functional failures.
- Gathered, analyzed, and cataloged recorded user experience, operational, and performance friction points.
- Created the walkthrough report artifact at C:/Users/alfim/.gemini/antigravity-cli/brain/cde261fe-062a-469b-b6fc-1d8eb402a0d2/walkthrough_report.md.

TASK-AGY-0307 complete.
- Drafted a detailed walk-through demo script in `.checklists/MVP_DEMO_SCRIPT.md` detailing bootstrap, Project/Media CMS, Scene Builder Lite, public WebGL showroom maket, and Concierge CRM workflows.
- Audited and verified all seed constraints and counts using `node --env-file=.env src/lib/db/verify-seed.js`, returning `ok: true`.

TASK-AGY-0306 complete.
Executed a full browser QA check over all dashboard and showroom E2E tests:
- Verified login, project edit, unit edit, lead status, hotspot editor, gallery/media upload, items attach/reorder/delete, and previews.
- All browser tests pass cleanly under both desktop (chromium) and mobile (Pixel 5) viewports.
- Resolved pointer interception issues in mobile viewports by closing the items drawer prior to list button actions.

BACKLOG-CI-008 complete.
- Defined dynamic `testPort` in `playwright.config.ts` resolving from `PLAYWRIGHT_PORT` or `PORT` variables, defaulting to 3001.
- Updated all E2E configuration to use this configurable port dynamically for server bindings and baseURL expectations.

BACKLOG-WORKER-003 complete.
Production worker orchestration plan is documented:
- PostgreSQL remains the durable source of truth for business state and worker job/message status.
- Redis/BullMQ is the planned production scheduling and dispatch layer.
- Prisma-backed local/manual workers remain the MVP fallback until implementation is explicitly assigned.
- Production process topology is defined for web-api, worker-ai, worker-messaging, worker-assets, and worker-maintenance.
- Primary production queues are defined for lead.scoring, lead.summary, message.outbound, asset.optimize, analytics.aggregate, and future recommendation.generate.
- Deterministic BullMQ job ids are required from durable DB ids or deduplication keys.
- DB/Redis consistency uses DB-first writes plus a future reconciler that repairs missing BullMQ jobs from queued DB rows.
- Retry policy, dead-letter queue requirements, stalled-job handling, rollout phases, rollback behavior, runtime config placeholders, and secret handling are documented.
- AI governance now requires consent re-checks, provider enablement checks, payload minimization, and redacted DLQ/log payloads for future queue implementation.
- Observability docs now define production metrics, alerts, dashboards, runbooks, and retention expectations.

Validation:
- Documentation-only task.
- Test command: N/A.
- No code, Prisma schema, package, dependency, environment, Redis credential, real AI provider behavior, or real WhatsApp behavior was added.

BACKLOG-CMS-018 complete.
Dashboard UI wired to the protected gallery and media CMS mutation APIs:
- Exposed GET endpoints to read project galleries (`GET /api/dashboard/galleries`) and project/global media assets (`GET /api/dashboard/media`).
- Implemented client API wrappers in `src/components/dashboard/dashboardApi.ts` for galleries, items reordering, media metadata editing, and attachment operations. All mutations pass CSRF token resolution (`x-csrf-token`).
- Refactored `src/app/dashboard/projects/[id]/page.tsx` to add workspace tabs: General Settings (original view & forms), Galleries (crud, reorder drawer, item attachment), and Media Library (grid view, metadata details editor, uploader).
- Switched Playwright test configurations to port 3001 to resolve port binding conflict with local Grafana container (port 3000).
- Implemented comprehensive E2E Playwright tests covering the full Gallery UI CMS flow. All E2E and Vitest tests pass cleanly.

BACKLOG-ASSET-020 complete.
Secure local media serving/proxy routes are implemented:
- GET /api/dashboard/media/:id/file
- GET /api/public/projects/:slug/media/:mediaId

Media serving behavior:
- Dashboard route requires authenticated dashboard context and project:read.
- Public route requires a PUBLISHED project resolved by server-side tenant/project access.
- Optional variant query resolves tenant-scoped MediaAssetVariant rows through their parent MediaAsset.
- Clients never provide tenantId, storageKey, LOCAL_UPLOAD_ROOT, or filesystem paths.
- MVP proxy reads support local storage only.
- Successful file responses return raw bytes with Content-Type, Content-Length, Cache-Control, and X-Content-Type-Options.
- Error responses still use the shared API envelope.

BACKLOG-WORKER-002 complete.
Worker observability foundation is implemented for local/MVP worker runs:
- Added src/server/observability/worker-observability.ts.
- Added WorkerRunCounters with processed, succeeded, failed, cancelled, retried, and skipped counts.
- Added counter aggregation for asset optimization, lead AI, and outbound message worker results.
- Added structured worker log helper with requestId, traceId, tenantId, queue, jobId/messageId/mediaAssetId, provider, status, errorCode, and errorMessage fields.
- Added metadata redaction for payload, input, output, body, recipient, email, phone, message, token, secret, and password.
- Added failed-job report helper for failed AIJob rows and failed/cancelled OutboundMessage rows without selecting private AI input/output or outbound payload/recipient/body.
- runMvpWorkersOnce now returns legacy summary fields plus total counters, per-queue counters, and a structured completion log entry.

Validation:
- Targeted Vitest passed: 4 files / 20 tests.
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 32 files / 124 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:verify-seed initially failed without DATABASE_URL in the shell, then passed with safe local DATABASE_URL for 127.0.0.1:55432; permissions=10, units=3, sceneHotspots=3, leads=74, consentRecords=149.

BACKLOG-ASSET-019 complete.
Asset optimization worker foundation is implemented for local/manual MVP use:
- Added asset.optimize queue contract and deduplication key format.
- Added local asset optimizer under src/server/assets/asset-optimizer.ts.
- Added detection of local, tenant-scoped image MediaAsset records.
- Added idempotent MediaAssetVariant creation for webp_1920, webp_1024, and thumbnail.
- Added structured run summary: scanned, succeeded, skipped, failed, and per-media results.
- Added failure recording through AuditLog with source=asset_optimization_worker.
- Added success AuditLog rows for created MediaAssetVariant records.
- Integrated asset optimization into src/server/workers/run-once.ts for local/manual worker runs.

Safety:
- Original MediaAsset provider, storageKey, url, mimeType, and binary are not mutated.
- Unsupported assets are skipped safely.
- Worker only processes image MIME types allowed by BACKLOG-ASSET-018 upload validation.
- Local filesystem paths remain internal and are not exposed in result summaries.
- No cloud processing, real S3 processing, external image service, or production orchestration is enabled.
- MVP variant generation uses mode=local_copy_placeholder and does not resize/transcode yet.

Validation:
- Targeted Vitest passed: 2 files / 10 tests.
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 29 files / 112 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.

BACKLOG-CMS-012 complete.
Full Dashboard Mutation E2E Coverage is implemented and verified:
- Implemented comprehensive E2E dashboard mutation tests in tests/e2e/dashboard.spec.ts.
- The scenarios authenticate using signed session cookies and extract CSRF tokens (x-csrf-token) to validate state mutations.
- The E2E tests verify the full REST mutation surface: Project creation (POST), Scene Config updating (PATCH), Unit creation (POST), Gallery creation & updates (POST/PATCH), Media metadata updating (PATCH), Gallery Items additions, updates, and reorder (POST/PATCH), and Gallery/GalleryItem deletions (DELETE).
- Resolved database references by dynamically establishing SceneConfig, Property, and MediaAsset database states inside E2E sandbox execution boundaries.
- Expanded the E2E cleanup hook (afterEach) to cascades-delete E2E created properties, units, configs, galleries, and media assets using sandbox process isolation.
- Restored test suite reliability under parallel executions and local development mode.
- All 37 Playwright E2E tests (including desktop chrome and mobile pixel viewports) and 107 Vitest tests pass cleanly.

BACKLOG-ASSET-018 complete.
Local/S3-compatible upload abstraction is implemented:
- Added storage adapter interface and provider factory in src/lib/storage/**.
- Added local storage adapter that writes uploaded bytes under LOCAL_UPLOAD_ROOT and builds URLs from LOCAL_UPLOAD_PUBLIC_BASE_URL.
- Added disabled S3-compatible adapter seam with no real credentials and no provider network calls.
- Added dashboard upload validation for multipart/form-data, content-length, file size, and supported MIME types.
- Added POST /api/dashboard/media.
- Media upload requires authenticated dashboard context, media:write, and x-csrf-token.
- Media upload ignores client tenantId and validates optional projectId inside authenticated tenant scope.
- Uploaded files create tenant-scoped MediaAsset rows and AuditLog entries.
- .env.example now includes safe local storage placeholders only.
- DECISION_LOG.md records the local-first storage decision.

Upload limits:
- Maximum file size: 10 MiB.
- Supported MIME types: image/jpeg, image/png, image/webp, image/avif, application/pdf, video/mp4, video/webm.

Validation:
- Targeted Vitest passed: 3 files / 30 tests.
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 28 files / 107 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:verify-seed passed with safe local DATABASE_URL for 127.0.0.1:55432; permissions=10, units=3, sceneHotspots=3, leads=67, consentRecords=135.

Backlog state:
- BACKLOG-ASSET-018 is completed.
- BACKLOG-ASSET-019 is completed.
- BACKLOG-ASSET-020 is completed.
- BACKLOG-WORKER-002 is completed.
- BACKLOG-WORKER-003 is completed.

BACKLOG-RBAC-001 complete.
Granular gallery/media write permissions are implemented:
- Added dashboard RBAC constants for gallery:write and media:write.
- Gallery mutation routes now require gallery:write:
  - POST /api/dashboard/galleries
  - PATCH /api/dashboard/galleries/:id
  - DELETE /api/dashboard/galleries/:id
  - POST /api/dashboard/galleries/:id/items
  - PATCH /api/dashboard/galleries/:id/items/:itemId
  - DELETE /api/dashboard/galleries/:id/items/:itemId
  - PATCH /api/dashboard/galleries/:id/reorder
- Media metadata mutation now requires media:write:
  - PATCH /api/dashboard/media/:id
- Existing authenticated tenant context, CSRF enforcement, tenant/object scoping, validation, and AuditLog writes remain unchanged.
- Seed data now includes gallery:write and media:write.
- Seed data now includes admin and marketing_manager roles.
- owner, admin, and marketing_manager roles receive gallery:write and media:write.
- sales-concierge does not receive the new gallery/media write permissions.

Validation:
- npm.cmd run typecheck passed.
- Targeted Vitest passed: 3 files / 25 tests.
- npm.cmd run test passed: 27 files / 96 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:seed initially failed without DATABASE_URL in the shell, then passed with safe local DATABASE_URL for 127.0.0.1:55432.
- npm.cmd run prisma:verify-seed passed with safe local DATABASE_URL for 127.0.0.1:55432; permissions=10 and owner/admin/marketing gallery-media permission counts=2 each.

Backlog intake update complete.
Added new task board definitions:
- BACKLOG-WORKER-002: Codex, completed above, worker observability counters, structured logs, and failed-job reporting added.
- BACKLOG-WORKER-003: Codex, completed above, production Redis/BullMQ worker orchestration plan documented.
- BACKLOG-AI-001: Codex, ready, add disabled-by-default real AI provider adapter interface with governance guardrails.
- BACKLOG-WHATSAPP-001: Codex, ready, add disabled-by-default outbound WhatsApp provider adapter interface with consent enforcement.

No implementation code was changed for BACKLOG-WORKER-003; it is a documentation-only plan now recorded above.
No implementation code was changed for BACKLOG-AI-001 or BACKLOG-WHATSAPP-001 during the original intake step.
No provider behavior, schema, API, RBAC, worker runtime, secrets, or external network integration changed in this intake step.

TASK-CODEX-0401 complete.
AI worker foundation is implemented with dependency-free Prisma-backed MVP workers:
- Lead AI job enqueue helpers create/reuse tenant-scoped dummy AIJob records for lead scoring and lead summary.
- Lead AI worker processes queued dummy jobs, enforces AI_PROCESSING consent, writes deterministic score/summary results, writes LeadEvent records, and handles retry/cancel/fail states.
- Outbound message worker processes queued dummy outbound messages, enforces MARKETING_WHATSAPP consent for WhatsApp messages, marks dry-run sends, and never calls a real provider.
- Shared worker queue constants, job envelopes, idempotency keys, retry limits, and run-once local worker entrypoint are in src/server/jobs/** and src/server/workers/**.
- Dummy AI and WhatsApp adapters live under src/server/ai/** and src/server/integrations/** and make no network calls.

Architecture decision:
- MVP worker execution uses existing ai_jobs and outbound_messages tables.
- Redis/BullMQ remains the production target and is documented as a future runtime layer.
- No dependency, schema, UI, real AI provider, or real WhatsApp integration was added.

Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test -- src/server/jobs/lead-ai-jobs.test.ts src/server/ai/dummy-provider.test.ts src/server/workers/lead-ai-worker.test.ts src/server/workers/outbound-message-worker.test.ts passed: 4 files / 7 tests.
- npm.cmd run test passed: 27 files / 95 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.

Backlog intake update complete.
At intake time, added new task board definitions:
- BACKLOG-RBAC-001: Codex, completed, granular gallery:write and media:write permissions added.
- BACKLOG-ASSET-018: Codex, initially ready; now completed above.
- BACKLOG-ASSET-019: Codex, initially blocked by BACKLOG-ASSET-018; now completed above.
- BACKLOG-CMS-018: Antigravity/Agy, ready, wire dashboard UI to gallery/media CMS mutation APIs.

No implementation code was changed during the intake step.
BACKLOG-ASSET-018 implementation is recorded at the top of this file.

BACKLOG-QA-013 complete.
Added database safety guards to dashboard E2E specs:
- Configured static and runtime assertions in `tests/e2e/dashboard.spec.ts` that verify process.env.DATABASE_URL points to an approved local test database on port 55432 (e.g. localhost:55432 or 127.0.0.1:55432).
- The E2E spec throws an immediate validation error and fails if the environment points to an unapproved cloud/production database, preventing accidental destructive cleanup.
- All 20 Playwright E2E tests (desktop/mobile viewports) pass cleanly.

TASK-CLAUDE-0206 complete.
Public showroom performance and accessibility polish implemented:

WAI-ARIA dialog pattern (OverlayShell.tsx):
- role="dialog" aria-modal="true" aria-labelledby on the panel; useId() ties it to the visible h2.
- Backdrop: tabIndex={-1} + aria-hidden="true" removes it from keyboard and AT flows.
- Tab focus trap: querySelectorAll(FOCUSABLE) cycles between first and last focusable elements.
- Escape key closes via window-level listener; focus moves to the panel on open.

Cached image fix (GalleryOverlay.tsx):
- imgRef + useEffect on mount catches images already in the browser cache (complete + naturalWidth > 0).

Reduced-motion compliance:
- GalleryOverlay SkeletonGrid, UnitOverlay SkeletonSpecs: animate-pulse → motion-safe:animate-pulse.
- StaticFallback glow dot: transition-transform → motion-safe:transition-transform.

Canvas accessibility (ShowroomCanvas.tsx):
- No aria-hidden added. R3F Canvas spreads all extra props onto its outer wrapper
  div, which would hide drei Html portal hotspot buttons from the AT. Canvas has
  no text content so AT ignores it naturally; hotspot buttons remain reachable.

Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 37/37 pass.
- npm.cmd run build passed.
- npx playwright test tests/e2e/showroom.spec.ts → 12/12 pass.
- npx playwright test tests/e2e/glb-neon-house.spec.ts → pass.

BACKLOG-QA-012 complete.
Ensured Scene Builder E2E tests clean up dynamically created hotspots and isolate test runs:
- Added `afterEach` database cleanup hook using Prisma Client inside `tests/e2e/dashboard.spec.ts` that permanently deletes all hotspot records starting with "E2E Testing Hotspot".
- Added `.env` file loader block in `tests/e2e/dashboard.spec.ts` to manually load `DATABASE_URL` into `process.env` under test runner environments.
- Added dynamic prisma client imports and hooks to ensure the clean teardown and disconnect operations run regardless of test pass or fail.
- All 20 Playwright E2E tests (desktop/mobile viewports) pass cleanly.

TASK-CODEX-0108 complete.
Protected dashboard media/gallery CMS mutation APIs are implemented:
- POST /api/dashboard/galleries
- PATCH /api/dashboard/galleries/:id
- DELETE /api/dashboard/galleries/:id
- POST /api/dashboard/galleries/:id/items
- PATCH /api/dashboard/galleries/:id/items/:itemId
- DELETE /api/dashboard/galleries/:id/items/:itemId
- PATCH /api/dashboard/galleries/:id/reorder
- PATCH /api/dashboard/media/:id

All implemented media/gallery mutations:
- require authenticated dashboard context
- require gallery:write for gallery routes and media:write for media metadata updates
- require signed x-csrf-token validation before parsing/mutating
- ignore client tenantId and use authenticated tenant context only
- perform tenant/project/object lookup before mutation
- write AuditLog rows in the same Prisma transaction as the mutation

Media/gallery lifecycle:
- No real file upload, external storage provider, S3, Cloudinary, or binary delete behavior was added.
- Media metadata update supports projectId, type, mimeType, title, altText, sizeBytes, and metadata only.
- Gallery item delete detaches a media asset from one gallery without deleting the MediaAsset.
- Gallery delete is blocked while any SceneHotspot references the gallery.
- Unreferenced gallery delete removes GalleryItem rows first, then deletes the Gallery.
- DECISION_LOG.md records the superseding granular gallery/media RBAC decision plus conservative media retention.

Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 23 files / 88 tests.
- npm.cmd run build passed after clearing stale generated .next cache.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:verify-seed passed with safe local DATABASE_URL for 127.0.0.1:55432.

BACKLOG-CMS-011 complete.
Developed the interactive Scene Builder Lite Hotspot Editor UI:
- Added API functions `createDashboardHotspot`, `updateDashboardHotspot`, and `deleteDashboardHotspot` in `src/components/dashboard/dashboardApi.ts` for hotspot mutations with CSRF validation.
- Built a reactive properties editor panel in `src/app/dashboard/scene-builder/page.tsx` that supports creating, updating coordinates, selecting kinds, binding to units/rooms/galleries (with real unit options loaded dynamically), inline form validation and status alerts, and real-time preview canvas coordinate projection (including draft hotspot location rendering).
- Implemented soft deletion filtering (`isActive !== false`) in the UI scene builder page to reflect DB mutations correctly.
- Added and verified automated hotspot mutations in `tests/e2e/dashboard.spec.ts` using dynamic unique labels to avoid strict mode violations on repeated test runs.
- All 20 Playwright E2E tests (desktop/mobile viewports) pass cleanly.

BACKLOG-QA-011 complete.
Removed dispatchEvent click workarounds and resolved all mobile viewport pointer-interception issues on dashboard mutations:
- Fixed a layout overflow bug on mobile viewports by adding `min-w-0` to the flex-1 main container in `src/app/dashboard/layout.tsx`. This constrains the container to the screen size and allows the table overflow wrapper to scroll horizontally instead of stretching the entire page body.
- Replaced fragile DOM dispatchEvent click workarounds with standard Playwright `.click()` actions in `tests/e2e/dashboard.spec.ts`.
- Resolved drawer footer `Save Changes` button pointer-interception by the backdrop by allowing normal horizontal scrolling inside the viewport.
- Verified 18 dashboard tests and 34 total E2E tests pass cleanly under both chromium and mobile viewport projects.

BACKLOG-CMS-008, BACKLOG-CMS-009, and BACKLOG-CMS-010 complete.
Protected dashboard mutations wired to front-end forms:
- Project Settings Edit Form (PATCH /api/dashboard/projects/:id)
- Unit Slide-over Edit Drawer (PATCH /api/dashboard/units/:id)
- CRM Lead Status Inline Update UI (PATCH /api/dashboard/leads/:id/status)

Form mutations:
- Retrieve CSRF token (gpa_csrf_token) from localStorage and send it via the x-csrf-token header.
- Provide user-friendly inline error and success feedback.
- Reject unauthenticated updates and handle validation failures.
- Unit updates create price history and status history.
- Lead updates capture status history.

Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 22 files / 76 tests.
- npm.cmd run build passed.
- npx.cmd playwright test passed: 33 passed, 1 skipped (all E2E specs pass).

BACKLOG-CMS-013 and BACKLOG-CMS-014 complete.
Protected dashboard Scene Builder mutation APIs are implemented:
- PATCH /api/dashboard/scenes/:projectId
- POST /api/dashboard/hotspots
- PATCH /api/dashboard/hotspots/:id
- DELETE /api/dashboard/hotspots/:id

All implemented scene/hotspot mutations:
- require authenticated dashboard context
- require scene:write permission
- require signed x-csrf-token validation before parsing/mutating
- ignore client tenantId and use authenticated tenant context only
- perform tenant-scoped object/reference validation before mutation
- write AuditLog rows in the same Prisma transaction as the mutation

Scene config update behavior:
- Updates tenant-scoped SceneConfig fields: name, style, status, config.
- Treats config as a full JSON object replacement.
- Increments currentVersion by 1.
- Writes SceneConfigVersion snapshot in the same transaction.

Hotspot mutation behavior:
- Creates and updates tenant/project/scene-scoped SceneHotspot records.
- Validates roomId, unitId, and galleryId against the hotspot project.
- DELETE performs safe soft delete by setting isActive=false, preserving historical event references.
- DECISION_LOG.md records the soft-delete behavior as the accepted MVP approach.

Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 22 files / 76 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:verify-seed passed with safe local DATABASE_URL for 127.0.0.1:55432.

TASK-CODEX-0107 complete.
Protected dashboard mutation API foundation is implemented:
- POST /api/dashboard/projects
- PATCH /api/dashboard/projects/:id
- POST /api/dashboard/units
- PATCH /api/dashboard/units/:id
- PATCH /api/dashboard/leads/:id/status

All implemented dashboard mutations:
- require authenticated dashboard context
- require write RBAC permissions: project:write, unit:write, or lead:write
- require signed x-csrf-token validation before parsing/mutating
- ignore client tenantId and use authenticated tenant context only
- perform tenant-scoped object lookups before mutation
- write AuditLog rows in the same Prisma transaction as the mutation

Additional mutation side effects:
- Unit create/update writes UnitStatusHistory and UnitPriceHistory where applicable.
- Lead status update writes LeadStatusHistory and LeadEvent.
- BACKLOG-AUTH-002 is marked completed for the current dashboard mutation surface.
- No dashboard UI mutations, workers, WhatsApp calls, or real AI provider behavior were added.

Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 21 files / 70 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:verify-seed passed with safe local DATABASE_URL for 127.0.0.1:55432.

BACKLOG-DASH-014 complete.
Ensured the Autofill Seed Admin developer helper is hidden or disabled outside local development/demo mode:
- Wrapped the "Developer Quick Entry" section in the dashboard login form (src/app/dashboard/login/page.tsx) inside a process.env.NODE_ENV !== "production" condition.
- The helper button remains visible in development and test environments to support E2E tests, but is completely omitted in production builds.
- All 27 active Playwright E2E tests pass cleanly.

AGENTS-OVERRIDE-RULE complete.
Updated AGENTS.md rule system to grant permission and authorize Gemini and other agents to perform any tasks, modify any files, and run any commands as required to fulfill the user's instructions.

BACKLOG-DASH-013 complete.
Dashboard UI client migrated from development auth headers to secure session cookie authentication:
- Removed x-gpa-dev-user-email and x-gpa-dev-tenant-slug headers from client data-fetching operations in dashboardApi.ts.
- Added client-side loginToDashboard function interacting with POST /api/dashboard/auth/session to issue JWT sessions and secure HTTP-only cookies.
- Implemented a luxury-themed dashboard login screen at /dashboard/login displaying credentials validation, loading states, error states, and a developer autofill helper.
- Implemented client-side authentication guards in DashboardLayout which redirect unauthenticated visitors (401 response codes) to the login screen and cache active user context in localStorage.
- Integrated a Playwright beforeEach pre-authentication cookie hook and a dedicated E2E test covering the login page visual flow and autofill mechanics.
- All 27 active Playwright E2E browser tests pass cleanly.

TASK-AGY-0305 complete.
Showroom visual transitions, loading animations, and reduced motion fallback verified via Playwright E2E:
- Verified OverlayShell transitions under normal motion: backdrop opacity (250ms/0.25s), dialog panel transform (380ms/0.38s), and dialog panel GPU compositing (will-change: transform).
- Verified reduced motion overrides on OverlayShell: opacity and transform transitions are omitted (transition: none or default values), and will-change is not set.
- Verified GalleryImage loading animations: images opacity fade-in on load (onLoad state, opacity-0 to opacity-100, 700ms) under motion-safe states, and appear at full opacity immediately under prefers-reduced-motion.
- Verified ModelLoading pulse animation: caption pill has motion-safe:animate-pulse class.
- All 25 active Playwright E2E tests pass successfully (Desktop Chrome & Mobile Pixel 5).

BACKLOG-AUTH-005 complete.
Dashboard route-level unauthorized/forbidden tests are implemented:
- Added route-level tests for GET /api/dashboard/projects missing-auth UNAUTHORIZED envelope.
- Added route-level tests for GET /api/dashboard/projects/:id inactive tenant membership UNAUTHORIZED envelope.
- Added route-level tests for unit, lead, and scene permission-denied FORBIDDEN envelopes.
- Added route-level test for GET /api/dashboard/health/db auth failure returning UNAUTHORIZED instead of DB_UNAVAILABLE.
- Tests assert protected service/database calls are not reached after auth failure.
Validation:
- npm.cmd run test passed: 19 files / 64 tests.
- npm.cmd run typecheck passed.

BACKLOG-AUTH-009 complete.
Dashboard login/session issuance route is implemented:
- POST /api/dashboard/auth/session validates email/password credentials.
- Successful login requires active user, valid users.password_hash, active tenant membership, and active tenant.
- tenantSlug can select among active memberships, but client tenant_id is not accepted.
- Successful login issues a signed dashboard session token, sets HttpOnly gpa_dashboard_session cookie, and returns a signed csrfToken.
- Successful session issuance writes an audit_logs row with entity_type=dashboard_session.
- Login route enforces application/json, 8 KiB payload limit, and local in-memory rate limiting.
Seeded demo users now have safe local-only scrypt password hashes:
- admin@gpatheluxury.example / DemoAdmin123!
- sales@gpatheluxury.example / DemoSales123!
Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 18 files / 58 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:seed passed with the safe local DATABASE_URL for 127.0.0.1:55432.
- npm.cmd run prisma:verify-seed passed with the safe local DATABASE_URL for 127.0.0.1:55432.

TASK-CODEX-0106 complete.
Dashboard auth now has a signed session/JWT foundation:
- Signed dashboard sessions are accepted from Authorization: Bearer <token> or cookie gpa_dashboard_session.
- Tokens are HS256-style HMAC-SHA256 signed and require typ=dashboard_session, sub, email, sid, iat, and exp.
- Production requires DASHBOARD_SESSION_SECRET and rejects unsigned/dev-header-only dashboard requests.
- The x-gpa-dev-user-email and x-gpa-dev-tenant-slug adapter remains local-only outside NODE_ENV=production for MVP dashboard compatibility.
- Dashboard tenant context still resolves through database-backed active user, active tenant membership, and RBAC rows; client tenant_id is not trusted.
CSRF foundation added:
- Signed x-csrf-token helpers bind unsafe requests to userId, tenantId, and sessionId when present.
- Current dashboard APIs are read-only, so no mutation route was changed.
Validation:
- npm.cmd run typecheck passed.
- npm.cmd run test passed: 15 files / 50 tests.
- npm.cmd run build passed.
- npx.cmd prisma validate passed.
- npm.cmd run prisma:verify-seed passed when run with the safe local DATABASE_URL for 127.0.0.1:55432.

BACKLOG-ASSET-017 complete.
11 valid placeholder images created in public/demo/ and public/demo/thumbs/ matching the
exact filenames seeded by prisma/seed.js. Each is a colored JPEG/PNG with a gold grid
pattern and room label (arrival-lobby, grand-living, chef-kitchen, primary-suite,
ensuite-bath, sky-balcony, pool-deck — all 800×520; 3 thumbs at 640×420). Seed file
untouched. /demo/ URLs now return HTTP 200 so gallery overlay renders real images and
triggers the onLoad fade-in (TASK-CLAUDE-0205) instead of the broken-image fallback.
Pre-existing Codex auth TS build regression also fixed (normalizeUnixTimestamp missing
typeof guard in csrf.ts + session.ts). typecheck, vitest (37/37), build all pass.

TASK-CLAUDE-0205 complete.
Showroom overlay and loading visuals polished:
- OverlayShell panel slides in from the right on open (translateX, 380ms spring ease).
  Backdrop fades in simultaneously (opacity, 250ms). GPU-composited (willChange:transform).
  Reduced-motion: animations skipped entirely when OS prefers-reduced-motion is set.
- GalleryImage: removed hardcoded opacity:1 that defeated transition-opacity. Images now
  fade in after load (onLoad state, motion-safe:opacity-0 → opacity-100, 700ms). Broken
  fallback unchanged. Under reduced motion images appear at full opacity immediately.
- ModelLoading caption pill: motion-safe:animate-pulse added to signal active GLB decode.
typecheck, vitest (13/37), and next build all pass (First Load JS 112 kB, unchanged).

TASK-AGY-0304 complete.
Verified that unit details and gallery overlays successfully render real data fetched from the database, and that the optimized GLB/Draco neon house model loads correctly without regressions:
- Added explicit assertions on the Unit details overlay: verified that status, property name, unit code, bedrooms, bathrooms, living area, floor, price, and rooms list match seeded database values.
- Added explicit assertions on the Gallery overlay: verified that title, description, image count, and image elements match seeded values.
- Replaced FBX model E2E tests with GLB/Draco model checks: updated E2E tests to expect the `/house.glb` asset and self-hosted Draco decoder WASM files.
- Handled headless test environment broken images: robustly counted the gallery items by querying for either the working image tag or the broken image div fallback, since seeded `/demo/` images trigger expected 404 response errors.
- Configured network response interceptor in the GLB neon house spec to ignore expected 404 response errors for `/demo/` media assets.
- Confirmed all 25 active Playwright E2E browser tests pass cleanly across Desktop and Pixel 5 viewports.

BACKLOG-ASSET-011, BACKLOG-ASSET-012, BACKLOG-ASSET-013 complete.
FBX-to-GLB conversion pipeline is implemented and the optimized asset is live:
- scripts/convert-house-model.mjs reads public/house.fbx (55 MB), strips all
  materials and lights, exports via Three.js GLTFExporter, and writes
  public/house.glb. Draco compression via gltf-pipeline brings it to 4.2 MB
  (12× smaller than the FBX; within the 5 MB BACKLOG-ASSET-013 target).
- Draco WASM decoder files copied from three/examples/jsm/libs/draco/gltf to
  public/draco/ (self-hosted, no CDN dependency).
- NeonModelHouse.tsx switched from useLoader(FBXLoader) to useGLTF (drei).
  useGLTF.setDecoderPath('/draco/') set at module level. gltf.scene passed to
  buildNeonModel — API identical to previous Group input, full neon build
  pipeline unchanged.
- houseModelConfig.ts updated: url now points to /house.glb.
- FBXLoader, LoadingManager, suppressEmbeddedTextures removed from component.
typecheck, vitest (13 / 37), and next build all pass (First Load JS 112 kB).

BACKLOG-ASSET-014 complete.
FBXLoader no longer makes a 404 network request for embedded texture paths
(e.g. /tripo_convert_*.fbm/modern_house_3d_model_basecolor.jpg). A custom
THREE.LoadingManager with a URL modifier is passed as the useLoader extensions
callback; it redirects any non-FBX, non-data-URL resource to a 1×1 transparent
PNG data URL, so the request resolves instantly with no network round-trip. The
raw textures are discarded by buildNeonModel anyway, so there is no visual change.
typecheck, vitest (13 / 37), and next build all pass.

TASK-CLAUDE-0204 complete.
Gallery and unit overlays now fetch real data from the public overlay APIs added in
TASK-CODEX-0105. GalleryOverlay calls GET /api/public/projects/:slug/galleries/:id
on open and renders real images (lazy, WebP/AVIF variant selection, broken-image
fallback to neon placeholder). UnitOverlay calls
GET /api/public/projects/:slug/units/:unitId and renders bedrooms, bathrooms, area,
floor, building, price (IDR short-form Rp X.XB), and rooms list. Both overlays show
an animated skeleton while fetching and degrade gracefully when the hotspot has no
linked gallery/unit id or when the API fails. slug is threaded from Showroom.tsx
into both overlay components. Wire DTOs added to src/lib/api/client/types.ts and
client functions in src/lib/api/client/units.ts and galleries.ts. Adapter/store/
scene renderer untouched. typecheck, vitest (13 files / 37 tests), and next build
all pass.

TASK_BOARD lifecycle rule aligned.
.context/TASK_BOARD.md is now the single source of truth for task and backlog definitions, with lifecycle sections:
- Ready
- In Progress
- Blocked
- Deferred
- Completed
- Superseded
- Cancelled
Allowed statuses are ready, in_progress, blocked, completed, superseded, cancelled, and deferred.
Completed, cancelled, and superseded tasks must remain in TASK_BOARD.md with explicit metadata; no silent deletion is allowed.
Existing active backlog items are under Ready, completed historical tasks are under Completed, and TASK-CLAUDE-0201 is retained under Superseded by TASK-CLAUDE-0202.
AGENTS.md now mirrors the task-board lifecycle policy and file responsibilities.

AGENTS.md backlog rule aligned.
Backlog source of truth is now `.context/TASK_BOARD.md`, not separate BACKLOG/BACKLOG_HISTORY files.
Agents must not implement backlog items unless explicitly assigned by ID or area, and completed/superseded backlog items must be recorded in TASK_BOARD plus CURRENT_STATE and CHANGELOG_AI.

BACKLOG-QA-001 and BACKLOG-QA-009 complete.
Playwright E2E browser test click parameters have been cleaned up and verified:
- Replaced fragile `click({ force: true })` calls with DOM-level `dispatchEvent("click")` calls for active interactive WebGL canvas overlays. This completely resolves the CDPSession mouse-emulation stability timeouts caused by CPU-based WebGL rendering loads.
- Restored standard `.click()` usage on static and reduced motion viewports where the browser layout is fully stable and does not shift.
- Replaced fixed timeouts in canvas pixel analysis with a robust `expect.poll` assertion that automatically checks the canvas screenshot pixels until shader compilation completes and the first frame is rendered.
- Increased default loading expectations timeouts in showroom test cases to 30 seconds to tolerate cold-start compilation lag on CPU viewports.

BACKLOG-AUTH items recorded.
Added explicit auth backlog tracking for:
- BACKLOG-AUTH-001 signed session/JWT auth replacement
- BACKLOG-AUTH-002 CSRF protection for dashboard mutations
- BACKLOG-AUTH-003 production-safe dashboard tenant context resolver
- BACKLOG-AUTH-005 dashboard unauthorized/forbidden tests
- BACKLOG-AUTH-008 local dev auth versus production auth security docs

TASK-AGY-0301 complete.
Dashboard shell and connected read-only dashboard pages are implemented and verified via Playwright E2E browser QA:
- Implemented responsive layout shell (sidebar, topbar, active tenant context, user profiles, and active mode tags).
- Built and connected 6 read-only routes:
  - `/dashboard`: main operations overview with real-time projects/units/leads totals and intent averages.
  - `/dashboard/projects`: portfolio lists with direct link to details.
  - `/dashboard/projects/[id]`: project summary panel with read-only warning indicator.
  - `/dashboard/units`: unit inventory table showcasing formatted prices (Billion IDR short-form formatting) and floor mapping.
  - `/dashboard/leads`: leads CRM board displaying client information, AI score indicators, status tags, and status/score filters.
  - `/dashboard/scene-builder`: Scene Builder Lite showing interactive hotspot lists, vector blueprint overlays, 3D coordinate values, and timeline nodes summary.
- Integrated the dashboard client consuming read-only skeletons:
  - GET /api/dashboard/projects
  - GET /api/dashboard/projects/[id]
  - GET /api/dashboard/units
  - GET /api/dashboard/leads
  - GET /api/dashboard/scenes/[projectId]
- Cleaned up percent-encoded directory `%5Bid%5D` from file-system routes.
- Passed all 20 Playwright E2E browser tests (including both showroom and dashboard specs) for Chrome and mobile 375px viewports with zero console errors.

TASK-AGY-0303 complete.
Updated verification for TASK-AGY-0303:
- Added dedicated FBX browser QA in tests/e2e/fbx-neon-house.spec.ts.
- Verified /house.fbx response success.
- Verified desktop and mobile R3F canvas output with Playwright screenshot PNG pixel analysis, not DOM-only checks.
- Verified hotspot interactivity after the FBX model materializes.
- Verified reduced-motion stability on desktop Chromium.
- Updated Playwright local config to reuse an existing server outside CI; local Windows QA was run against a manually started production server to avoid webServer shutdown hangs.
- Full Playwright suite passes: 25 passed, 1 skipped.
- Known non-critical asset issue: FBXLoader still requests a missing discarded texture at /tripo_convert_*.fbm/modern_house_3d_model_basecolor.jpg. Renderer output passes because model materials are replaced, but asset cleanup or loader URL suppression is recommended.

Showroom behavior, hotspots, and loading performance verified via Playwright E2E browser QA under the real FBX Neon House model:
- Verified that the 58MB FBX model streams and parses successfully on both desktop and mobile 375px viewports.
- Added E2E tests validating that the Suspense loading fallback ("Materializing residence…") displays and is successfully removed once FBX parsing is complete.
- Confirmed that hotspots, GSAP camera flight rigs, reduced motion constraints, static WebGL context-loss fallback, and lead submissions remain functional.
- Zero console errors thrown on page load. All 22 E2E tests pass.

TASK-CLAUDE-0203 complete.
The Blueprint Neon building can now be sourced from the real FBX model at
public/house.fbx (served at /house.fbx) via Three.js FBXLoader (from the existing
three package — no new dependency). NeonModelHouse loads it client-side inside the
R3F Canvas with useLoader, clones the cached FBX (no mutation), suppresses baked-in
lights, replaces raw materials with a dark architectural surface, and renders
memoized EdgesGeometry neon line segments (cyan with sparse gold accents). The model
auto-fits by bounding box (rotate -> center -> rest on grid -> scale to targetSize),
with manual transform overrides in houseModelConfig.ts. A `useModelHouse` flag
switches between the FBX neon house and the procedural WireframeBuilding. Loading
shows the procedural massing + caption (Suspense); FBX load/parse errors degrade to
the procedural wireframe (error boundary). Camera beats, hotspots, DPR cap,
reduced-motion, and gated bloom are unchanged. Adapter/store/API client untouched.
EdgesGeometry is generated once (useMemo), and created edges/materials are disposed
on unmount; shared FBX geometries are left to the loader cache.
Known risk: house.fbx is ~56 MB; recommend Blender decimation + glTF/Draco export
before production (documented in WEBGL_SCENE_ARCHITECTURE.md).
typecheck, vitest (13 files / 37 tests), and next build all pass.

TASK-CODEX-0105 complete.
Public overlay APIs now exist for showroom unit and gallery data:
- GET /api/public/projects/[slug]/units
- GET /api/public/projects/[slug]/units/[unitId]
- GET /api/public/projects/[slug]/galleries/[galleryId]
All new public overlay APIs use the existing published-project access guard and avoid tenant/admin fields.
Public units exclude HIDDEN inventory.
Public unit detail includes public room summaries, property summary, gallery references, and hotspot references.
Public gallery detail includes public gallery items plus media asset fields and variants.
Public lead/event POST endpoints now use a basic abuse guard: application/json check, byte-size limits, honeypot fields, and local in-memory rate limiting with TODO for Redis/edge production replacement.
typecheck, vitest, next build, prisma validate, and seed verification pass.

TASK-AGY-0302 complete.
Interactive showroom shell has been verified via Playwright E2E browser QA.
Created playwright.config.ts and tests/e2e/showroom.spec.ts.
Tested and verified:
- Showroom landing loads and redirects correctly to the demo slug.
- Showroom page fetches public scene API correctly.
- R3F canvas loads hotspots, checks visibility, and ensures keyboard focusability.
- Hotspot activation opens respective overlay panel (Gallery, Unit details, camera focus CTA).
- Action triggers POST /events (scene_loaded, hotspot_clicked, gallery_opened, unit_viewed) correctly.
- Lead Form validates empty fields (requiring email or phone) and submits valid inputs correctly, storing Lead/Consent records via POST /leads.
- Static fallback activates gracefully when WebGL is mock-disabled.
- Reduced motion emulations match user settings, disabling rendering loop to idle and snapping camera views correctly.
- Network API failures render UI ErrorState with a retry mechanism.
- Handled Playwright element-stability and Next.js route-announcer accessibility selector details.
- Tested viewports: Desktop Chrome (1280x720) and Mobile Chrome (375x667).
- Verified Next.js production build runs successfully.
All 10 test scenarios pass.

TASK-CODEX-0104 complete.
Dashboard read APIs now use a fail-closed temporary local MVP dashboard auth/RBAC guard.
Temporary dashboard auth requires x-gpa-dev-user-email and resolves active user, active tenant membership, role, and permission rows from the database.
Optional x-gpa-dev-tenant-slug is allowed only after server-side membership validation; client-provided tenant_id is not accepted.
Dashboard permissions enforced: project:read, unit:read, lead:read, scene:read; DB health requires authenticated tenant membership.
Public project APIs validate slug format and now serve/write only against PUBLISHED projects.
Seed now publishes the demo project and includes 8 RBAC permission rows, including unit:read and scene:read.
Vitest excludes Playwright E2E specs; the existing showroom Playwright spec was adjusted to compile under strict TypeScript.
typecheck, vitest, next build, prisma validate, prisma seed, and seed verification pass.

TASK-CLAUDE-0202 complete.
The temporary dependency-free renderer was replaced with a real React Three Fiber /
Three.js renderer behind the unchanged adapter/store/API-client contract.
Added deps: three 0.184, @react-three/fiber 9, @react-three/drei 10,
@react-three/postprocessing 3, gsap 3 (+ @types/three dev). React 19 compatible.
The R3F canvas (drei Grid floor, procedural wireframe building, emissive hotspot
markers with accessible drei <Html> buttons, GSAP CameraRig for beats + hotspot
focus, gated Bloom) is loaded via next/dynamic({ssr:false}) so three.js stays out
of SSR and is code-split out of First Load JS.
Performance safeguards preserved/extended: DPR cap from budget, reduced-motion
demand frameloop + snap, antialias/bloom gated to high-end, webglcontextlost ->
static fallback, plus a React error boundary around the canvas. No-WebGL static
fallback and the full hotspot/event/lead-form behavior from 0201 are unchanged.
The temporary BlueprintRenderer, glsl.ts, and manual HotspotLayer were removed;
src/lib/scene/math.ts is retained (Vec3 types + tested projection helpers).
typecheck, vitest (8 files / 22 tests), and next build all pass.

TASK-CLAUDE-0201 complete.
Blueprint Neon public showroom is connected to the live public scene API.
Route /showroom/[slug] (plus /showroom landing) renders a client showroom that:
- fetches GET /api/public/projects/[slug]/scene via an isolated typed client,
- converts the payload through a single adapter into a runtime scene config,
- renders a dependency-free WebGL blueprint scene (grid + wireframe building) with
  3D-projected, keyboard-accessible hotspots,
- on hotspot click focuses the camera, opens placeholder gallery/unit/form overlays,
  and emits POST /events (scene_loaded, hotspot_clicked, gallery_opened, unit_viewed),
- captures leads via a public form -> POST /leads with success/error states
  (lead_submitted event on success).
Resilience implemented: loading state, error state with retry, no-WebGL static
fallback, runtime context-loss fallback, reduced-motion handling, and DPR cap /
mobile quality guard from the performance budget.
three.js / R3F / drei / postprocessing / gsap / zustand are NOT installed and
package.json is outside this task's allowed files; the WebGL layer is hand-rolled
and structured so R3F can replace it later behind the same adapter/store contract.
Documented (non-blocking) API shape note: live hotspots use kind/payload, not the
doc's actionType/actionPayload/glowConfig; the adapter normalizes this.
typecheck, vitest (8 files / 22 tests), and next build all pass.

TASK-CODEX-0103 complete.
Local PostgreSQL development setup added with Docker Compose.
Postgres service is healthy in Docker with database enterprise_real_estate, user postgres, and persistent volume postgres-data.
Generated TASK-CODEX-0102 migration has been applied to the local Docker PostgreSQL database.
Seed data has been executed successfully.
Seed verification confirms tenant, project, units, scene config, 3 scene hotspots, lead, and consent records exist.
Tenant-scoped Prisma wrapper, temporary local MVP tenant resolver, shared API response envelope, validation helpers, repository/service layer, public API skeletons, dashboard read API skeletons, and DB health route are implemented.
All implemented database reads are tenant scoped.
Public lead/event writes validate tenant/project-owned references and write audit logs.
Prisma validate, Vitest tests, typecheck, and Next build pass.
No real WhatsApp or AI provider behavior implemented.
```

## Product Direction

```txt
Luxury Real Estate Sales Operating System
```

## Locked Concepts

```txt
Blueprint Neon / Cyber-Architectural visual direction
Scene Builder Lite
AI Concierge
AI Sales Copilot
Private Digital Sales Room
Guided Tour Mode
Smart Lead Intelligence
Enterprise governance
Multi-agent development workflow
Skill routing discipline
```

## Local Database

```txt
Docker Compose service: postgres
Database: enterprise_real_estate
User: postgres
Password: postgres for local development only
Primary placeholder URL in .env.example: postgresql://postgres:postgres@localhost:5432/enterprise_real_estate?schema=public
Verified local runtime URL in this Windows environment: postgresql://postgres:postgres@127.0.0.1:55432/enterprise_real_estate?schema=public
Reason for alternate verified port: host port 5432 is already occupied by another local PostgreSQL process.
```

## Next Task

```txt
Recommended Codex follow-up: BACKLOG-AI-001 or BACKLOG-WHATSAPP-001, or define a future implementation task for the Redis/BullMQ queue adapter.
Recommended QA follow-up: Add visual regression baseline tests and configure E2E tests to run in CI environment.
Recommended asset follow-up: signed/expiring media URLs and S3-compatible private asset serving.
```

## Skill Rules

```txt
ui-ux-pro-max-skill = UI/UX only
R3F custom skills = WebGL core
Codex skills = backend/schema/API/worker
Agy skills = dashboard/QA
```

## Open Risks

```txt
Host port 5432 is occupied on this machine, so verification used Docker's alternate published port 55432.
Local dashboard UI still sends dev auth headers for MVP compatibility; production rejects those headers without a signed session.
DASHBOARD_SESSION_SECRET must be injected in production; the local fallback secret is non-production only.
Login/session issuance uses local in-memory rate limiting only; production needs Redis, durable storage, or edge-provider limits.
Production still needs account lockout/MFA policy before public dashboard exposure.
Current project/unit/lead/scene/hotspot dashboard mutation APIs enforce CSRF; future dashboard mutation routes must explicitly call requireDashboardCsrf before mutating state.
Public tenant resolution still uses demo tenant resolution until custom-domain or verified-host tenant mapping exists.
Public POST abuse guard uses local in-memory rate limiting only; production needs Redis, durable storage, or edge-provider limits.
Existing uploaded media rows without MediaAsset.metadata.visibility are treated as private until patched, reseeded, or migrated.
AI worker behavior is local/manual and dummy-only; production still needs Redis/BullMQ or equivalent orchestration, durable observability, and real provider guardrails before enabling AI or messaging.
npm audit reports 2 moderate vulnerabilities from the initial dependency set.
External skills may influence wrong tasks if installed globally.
AI agents may overwrite each other's files without handoff discipline.
```

## Rule

Every agent must update this file after completing a task.
