# MVP Demo Walkthrough Script & QA Checklist

This document details the step-by-step script for demoing the Gpa The Luxury MVP locally and records the QA verification status for each phase.

---

## Phase 1: Environment Boot & Session Auth

### Walkthrough Script
1. Ensure the PostgreSQL database container is running:
   ```bash
   docker compose up -d postgres
   ```
2. Reset and seed the database to a clean, deterministic baseline:
   ```bash
   npm run db:reset
   npm run prisma:seed
   ```
3. Run the seed verification script:
   ```bash
   node --env-file=.env src/lib/db/verify-seed.js
   ```
4. Start the Next.js development server:
   ```bash
   npm run dev
   ```
5. Navigate to the Admin Dashboard Login page at:
   `http://127.0.0.1:3000/dashboard/login`
6. Click the **Autofill Seed Admin** helper button.
7. Click **Log In** to authenticate. You will be redirected to the main operations overview.

### QA Verification
- [x] Database migrations apply cleanly.
- [x] Seed data creates 10 permissions, 3 units, 3 scene hotspots, 80+ leads, and 160+ consent records.
- [x] verify-seed script returns `{ "ok": true }`.
- [x] Dashboard Login page validates inputs, handles autofill, redirects, and securely establishes signed JWT cookies.

---

## Phase 2: Project & Media CMS

### Walkthrough Script
1. From the dashboard navbar, click **Project CMS**.
2. Select the seeded project **Gpa The Luxury Residences** to open the workspace.
3. On the **General Settings** tab:
   - Click **Edit Project Details**.
   - Modify the description or name (e.g. append "Premium").
   - Click **Save Changes** and observe the green success banner.
4. Switch to the **Galleries** tab:
   - Click **+ Create Gallery**.
   - Fill in Title (`Grand Saloon Collection`), Slug (`grand-saloon`), and click **Save Gallery**.
   - Locate the new gallery card, and click **Manage Items**.
   - In the slide-over editor, attach available media assets, change their override title/caption, and use the ▲/▼ buttons to reorder items.
   - Close the items editor.
5. Switch to the **Media Library** tab:
   - Select files using the **+ Upload File** button to upload new local assets.
   - Click on any media thumbnail to open its metadata form. Update the Title and Alt Text, then click **Save Metadata**.

### QA Verification
- [x] Projects list and details view render correctly.
- [x] Project details can be updated with CSRF validation.
- [x] Gallery list shows item counts and unique slugs.
- [x] Gallery item attachment, detachment, and reordering persist properly.
- [x] Local storage uploader validates file size (<10MB) and formats, creating tenant-isolated MediaAsset records.
- [x] CSRF protection blocks requests without valid token.

---

## Phase 3: Scene Config (Scene Builder Lite)

### Walkthrough Script
1. Navigate to **Scene Builder Lite** in the sidebar.
2. Select **Gpa The Luxury Residences** from the project selector.
3. In the left panel, click on **Grand Living** hotspot to open its properties.
4. Modify the 3D position vectors (e.g. set X/Y/Z) or change the label text.
5. Click **Save Hotspot** and verify the changes persist.

### QA Verification
- [x] Scene config versions are successfully tracked in the database.
- [x] Hotspots list reads configuration coordinates accurately.
- [x] Add/Edit/Delete hotspots mutations pass E2E verification.

---

## Phase 4: Immersive Showroom & Lead Submission

### Walkthrough Script
1. Open a new browser tab at the public showroom route:
   `http://127.0.0.1:3000/showroom/gpa-the-luxury-residences`
2. Observe the code-driven Blueprint Neon maket loading skeleton and animations.
3. Rotate and explore the 3D WebGL viewport.
4. Hover over and click on the **Grand Living** hotspot.
5. Verify that the unit info overlay/gallery panel opens smoothly.
6. Scroll to the **Concierge Request Form** in the showroom overlay.
7. Fill in name, email, phone number, and consent check, then click **Request Presentation**.
8. Verify that the submission completes and shows a confirmation modal.

### QA Verification
- [x] Maket/3D canvas compiles and renders with no console errors.
- [x] Hotspots respond to viewport click triggers.
- [x] Viewport interactions track events in the database.
- [x] Leads form parses consent inputs, creates visitor leads, and logs outbound templated summaries.
- [x] Reduced motion styles fall back gracefully to a static, stable canvas.

---

## Phase 5: CRM Operations & AI Insights

### Walkthrough Script
1. Return to the dashboard and navigate to **Leads CRM**.
2. Locate the lead you just submitted in the list.
3. Click on the lead name to view details.
4. Inspect the **AI Intent Summary** and **AI Score** generated for the lead.
5. Change the lead status dropdown (e.g., transition from `NEW` to `CONTACTED`).
6. Save the status and verify the transition is successfully logged in the audit trail.

### QA Verification
- [x] CRM leads table lists all leads with intent scores and status.
- [x] Lead details display AI summaries.
- [x] Status changes require status reasons and populate UnitStatusHistory and UnitPriceHistory.
- [x] AuditLog records the actor user, timestamp, before/after states, and action type (CREATE/UPDATE/DELETE).
