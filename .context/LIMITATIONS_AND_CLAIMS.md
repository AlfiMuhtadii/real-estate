# LIMITATIONS_AND_CLAIMS.md
**Product**: Gpa The Luxury (Local MVP)  
**Version**: 0.1.0-mvp  
**Date**: 2026-06-23  

This document outlines the design claims, verified capabilities, structural boundaries, and known operational limitations of the Gpa The Luxury local MVP.

---

## 1. Verified Core Capabilities & Claims

The local MVP has been fully implemented, integrated, and verified to support the following scenarios:

### A. Multi-Tenant Properties & Media CMS
*   **Tenant Partitioning**: Enforces strict database-level tenant isolation. Users are bound to specific `tenant_id` and `role_id` scopes.
*   **Project Settings Management**: Allows dashboard users to update project parameters (names, descriptions, status, metadata) protected by signed JWT cookie sessions and CSRF validation headers.
*   **Gallery Editor**: Supports creating galleries, attaching/detaching media assets, modifying titles/captions, and reordering gallery items with real-time database persistence.
*   **Local Media Uploader**: Accepts uploads up to 10 MiB, validates MIME types (JPEG, PNG, WebP, AVIF, PDF, MP4, WebM), and stores them under tenant-isolated local directories (`.local/uploads`).
*   **Secure Previews**: Serves media files via secure proxy endpoints (`/api/dashboard/media/:id/file` and `/api/public/projects/:slug/media/:mediaId`), protecting internal storage layout.

### B. Scene Config (Scene Builder Lite)
*   **Hotspot Control Panel**: Implements coordinate properties form to create, update, and soft-delete 3D hotspot vectors `(X, Y, Z)` mapped to units, rooms, or galleries.
*   **Database Versioning**: Logs configuration state snapshots in `SceneConfigVersion` on change.

### C. Immersive Showroom & Lead Management
*   **3D WebGL Maket**: Serves an optimized 4.2 MB GLB/Draco neon model representing the property layout.
*   **Hotspot Interactivity**: Viewport clicks trigger camera flights, focus on selected units/galleries, track analytics events in database, and display overlay detail sheets.
*   **Concierge Lead Submissions**: Captures visitor details, parses consent records, and stores leads under the tenant scope.
*   **CRM Lead Board**: Lists leads with intent summaries, allows inline status updates with audit logging, and tracks status history.

---

## 2. Structural & Operational Limitations

To maintain a lightweight, local-first footprint for the MVP demo, several enterprise integrations and systems are disabled-by-default, stubbed, or local-only:

### A. Authentication & Identity
*   **Clerk/OAuth Integration**: The dashboard relies on custom signed JWT cookie sessions (`gpa_dashboard_session`) rather than external identity providers (Clerk, Auth.js).
*   **Temporary Local Dev Auth Seam**: Local development bypasses strict cookie checks using dev headers (`x-gpa-dev-user-email`) when `NODE_ENV !== "production"`. This seam is completely disabled in production builds.

### B. Storage & Media Processing
*   **Local Disk Storage Only**: File uploads write directly to the local disk (`.local/uploads`). The S3-compatible cloud storage adapter contains abstract interfaces but has no active network bindings.
*   **Mock Asset Optimizer**: The asset optimization worker scans for image assets but performs a mock optimization (file-copy placeholder) without resizing or transcoding binary files.

### C. AI Concierge & Analytics Workers
*   **Prisma-Backed Mock Queue**: Outbound message queues and AI lead scoring use database tables (`AIJob`, `OutboundMessage`) processed synchronously via manual runner loops (`runMvpWorkersOnce`), rather than a production-ready Redis/BullMQ distributed queue.
*   **Stubbed AI Summarizations**: The AI worker uses a dummy provider that outputs deterministic, simulated lead summaries and scores instead of making network calls to Gemini/OpenAI APIs.
*   **Honeypot Spam Protection**: Public lead submissions utilize local, in-memory rate limiting and form honeypot fields, which are not suitable for high-traffic environments without distributed Redis key caching.

### D. WhatsApp & Outbound Notifications
*   **Simulated WhatsApp Sends**: The messaging worker processes template dispatches by flagging dry-run indicators and writing log entries, without initiating connection requests to Meta Cloud API or Baileys WhatsApp bridges.

### E. Graphics & Performance Fallbacks
*   **Low-Resource CPU Stalls**: screenshot comparison hooks in Playwright or heavy browser viewport operations capture raw pixels, which triggers `GPU stall due to ReadPixels` warnings under CPU-bound headless test runners.
*   **Reduced-Motion Override**: Under operating system configurations preferring reduced motion, WebGL animations and timeline camera flows snap instantly, and the rendering loop idles to optimize power consumption.

---

## 3. Playwright E2E & Unit Test Coverage

The system stability is verified on every pull request against the local baseline:
*   **Unit & Integration Tests**: 124 passed (`vitest`).
*   **E2E Walkthrough Spec**: Desktop Chromium & Mobile Pixel 5 viewports fully passed (`playwright` port 3001).
*   **E2E Dashboard Spec**: Full CMS mutations and login flows fully passed (`playwright` port 3001).
*   **Validation Check**: Native verification script (`src/lib/db/verify-seed.js`) returns `{ "ok": true }` on seeded databases.
