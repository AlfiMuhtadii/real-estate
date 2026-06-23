import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Load .env manually if process.env.DATABASE_URL is not set
if (!process.env.DATABASE_URL) {
  try {
    const envPath = path.resolve(__dirname, "../../.env");
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, "utf-8");
      for (const line of envContent.split("\r\n").join("\n").split("\n")) {
        const parts = line.split("=");
        if (parts.length >= 2) {
          const key = parts[0]?.trim();
          let value = parts.slice(1).join("=").trim();
          if (value.startsWith('"') && value.endsWith('"')) {
            value = value.slice(1, -1);
          } else if (value.startsWith("'") && value.endsWith("'")) {
            value = value.slice(1, -1);
          }
          if (key) {
            process.env[key] = value;
          }
        }
      }
    }
  } catch (err) {
    console.error("Failed to load .env file:", err);
  }
}

// Safety Guard: Refuse to execute if DATABASE_URL doesn't target local test database
const dbUrl = process.env.DATABASE_URL || "";
const isApprovedDb = dbUrl.includes("localhost:55432") || dbUrl.includes("127.0.0.1:55432");
if (!isApprovedDb) {
  throw new Error(`Safety Guard: Refused execution on unapproved database URL: ${dbUrl}`);
}


const artifactDir = "C:/Users/alfim/.gemini/antigravity-cli/brain/cde261fe-062a-469b-b6fc-1d8eb402a0d2/screenshots";

// Ensure screenshot folder exists
if (!fs.existsSync(artifactDir)) {
  fs.mkdirSync(artifactDir, { recursive: true });
}

test.describe("MVP Demo Walkthrough Script Automation", () => {
  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];

  const cleanupDb = async () => {
    try {
      // Clean up lead data
      const leads = await prisma.lead.findMany({
        where: { name: "Jane Doe Demo" },
        select: { id: true }
      });
      const leadIds = leads.map(l => l.id);
      if (leadIds.length > 0) {
        await prisma.consentRecord.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.leadStatusHistory.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.leadEvent.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.leadInterest.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.aIJob.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.outboundMessage.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.interactionEvent.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
      }

      // Clean up gallery
      await prisma.galleryItem.deleteMany({
        where: { gallery: { slug: "grand-saloon" } }
      });
      await prisma.gallery.deleteMany({
        where: { slug: "grand-saloon" }
      });

      // Clean up media assets
      await prisma.mediaAsset.deleteMany({
        where: {
          title: { in: ["mock-upload-image", "E2E Uploaded Mock Image", "mock-upload-image.png"] }
        }
      });
    } catch (err) {
      console.error("Cleanup error:", err);
    }
  };

  test.beforeEach(async ({ page }) => {
    await cleanupDb();
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(`[ERROR] ${msg.text()}`);
      } else if (msg.type() === "warning") {
        consoleWarnings.push(`[WARN] ${msg.text()}`);
      }
    });
  });

  test.afterEach(async () => {
    await cleanupDb();
  });

  test.afterAll(async () => {
    // Write out console errors & warnings gathered during the run
    console.log("=== Demo Walkthrough Console Errors ===");
    console.log(consoleErrors.join("\n") || "(None)");
    console.log("=== Demo Walkthrough Console Warnings ===");
    console.log(consoleWarnings.join("\n") || "(None)");
  });

  test("Step-by-step walkthrough demo verification", async ({ page }) => {
    test.setTimeout(180000);

    // ---------------------------------------------------------
    // Phase 1: Environment Boot & Session Auth
    // ---------------------------------------------------------
    console.log("Starting Phase 1: Environment Boot & Session Auth...");
    
    // 1. Navigate to dashboard login
    await page.goto("/dashboard/login");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${artifactDir}/step-01-login-page.png` });

    // 2. Click Autofill Seed Admin button
    const autofillBtn = page.getByRole("button", { name: "Autofill Seed Admin" });
    await expect(autofillBtn).toBeVisible();
    await autofillBtn.click();
    await page.screenshot({ path: `${artifactDir}/step-02-login-autofill.png` });

    // 3. Click Authorize Access
    const loginBtn = page.getByRole("button", { name: "Authorize Access" });
    await expect(loginBtn).toBeVisible();
    await loginBtn.click();

    // Verify redirected to operations overview
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator("h1")).toContainText("Luxury Real Estate Operations");
    await page.screenshot({ path: `${artifactDir}/step-03-operations-overview.png` });

    // ---------------------------------------------------------
    // Phase 2: Project & Media CMS
    // ---------------------------------------------------------
    console.log("Starting Phase 2: Project & Media CMS...");

    // 4. Click Project CMS quick link or navbar link
    const toggleBtn = page.locator("button[aria-label='Toggle Navigation']");
    const isMobile = await toggleBtn.isVisible();
    if (isMobile) {
      await toggleBtn.click();
    }
    const projectCmsLink = page.locator("a[href='/dashboard/projects']").filter({ visible: true }).first();
    await expect(projectCmsLink).toBeVisible();
    await projectCmsLink.click();

    // Verify on projects page
    await expect(page).toHaveURL(/\/dashboard\/projects$/);
    await expect(page.locator("h1")).toContainText("Projects Portfolio");
    await page.screenshot({ path: `${artifactDir}/step-04-projects-list.png` });

    // 5. Select Gpa The Luxury Residences
    const demoProjectLink = page.locator("a[href='/dashboard/projects/10000000-0000-4000-8000-000000000501']").first();
    await expect(demoProjectLink).toBeVisible();
    await demoProjectLink.click();

    // Verify on project details workspace
    await expect(page).toHaveURL(/\/dashboard\/projects\/10000000-0000-4000-8000-000000000501$/);
    await expect(page.locator("h1")).toContainText("Gpa The Luxury Residences");
    await page.screenshot({ path: `${artifactDir}/step-05-project-details-general.png` });

    // 6. Edit Project Details
    const editProjectBtn = page.getByTestId("edit-project-button");
    await expect(editProjectBtn).toBeVisible();
    await editProjectBtn.click();
    await expect(page.locator("h2", { hasText: "Edit Project Settings" })).toBeVisible();

    const nameInput = page.locator("input[name='name']");
    await expect(nameInput).toHaveValue("Gpa The Luxury Residences");
    await nameInput.fill("Gpa The Luxury Residences Premium");

    const saveProjectBtn = page.locator("button", { hasText: "Save Changes" });
    await expect(saveProjectBtn).toBeVisible();
    await saveProjectBtn.click();

    // Verify success banner and name update
    await expect(page.locator("text=Project updated successfully.")).toBeVisible();
    await expect(page.locator("h1")).toContainText("Gpa The Luxury Residences Premium");
    await page.screenshot({ path: `${artifactDir}/step-06-project-details-updated.png` });

    // Restore name back to original to keep baseline clean
    await editProjectBtn.click();
    await nameInput.fill("Gpa The Luxury Residences");
    await saveProjectBtn.click();
    await expect(page.locator("text=Project updated successfully.")).toBeVisible();

    // 7. Switch to Galleries Tab
    const galleriesTab = page.getByTestId("tab-galleries");
    await expect(galleriesTab).toBeVisible();
    await galleriesTab.click();
    await page.screenshot({ path: `${artifactDir}/step-07-galleries-tab.png` });

    // 8. Create a new Gallery
    const createGalleryBtn = page.getByTestId("create-gallery-button");
    await expect(createGalleryBtn).toBeVisible();
    await createGalleryBtn.click();

    const galleryTitleInput = page.getByTestId("gallery-title-input");
    const gallerySlugInput = page.getByTestId("gallery-slug-input");
    const galleryDescInput = page.locator("textarea#galleryDescription");

    await galleryTitleInput.fill("Grand Saloon Collection");
    await expect(gallerySlugInput).toHaveValue("grand-saloon-collection");
    // Change to match script expectations
    await gallerySlugInput.fill("grand-saloon");
    await galleryDescInput.fill("Collection of grand saloon interior spaces and details");

    const saveGalleryBtn = page.getByTestId("save-gallery-button");
    await expect(saveGalleryBtn).toBeVisible();
    await saveGalleryBtn.click();

    // Verify gallery created successfully
    await expect(page.locator("text=Gallery created successfully.")).toBeVisible();
    const newGalleryCard = page.getByTestId("gallery-card-grand-saloon");
    await expect(newGalleryCard).toBeVisible();
    await page.screenshot({ path: `${artifactDir}/step-08-gallery-created.png` });

    // 9. Manage Gallery Items
    const manageItemsBtn = page.getByTestId("manage-gallery-items-grand-saloon");
    await expect(manageItemsBtn).toBeVisible();
    await manageItemsBtn.click();

    // Verify drawer visible
    await expect(page.getByTestId("items-drawer")).toBeVisible();
    await page.screenshot({ path: `${artifactDir}/step-09-gallery-items-drawer.png` });

    // Find and attach available media assets. Let's find arrival-lobby.jpg or grand-living.jpg
    // In our seed data, we have mediaAsset 10000000-0000-4000-8000-000000000901 (Arrival Lobby)
    const attachBtn = page.getByTestId("attach-media-10000000-0000-4000-8000-000000000901");
    await expect(attachBtn).toBeVisible();
    // Click attach button (fully responsive layout ensures click is not intercepted on mobile viewports)
    await attachBtn.click();

    // Verify it is attached (attached count becomes 1, title input 0 appears)
    await expect(page.getByTestId("item-title-input-0")).toBeVisible();
    await page.getByTestId("item-title-input-0").fill("Luxury Arrival Lobby Override");
    await page.getByTestId("item-caption-input-0").fill("Override caption for the luxury lobby area");
    // Track the PATCH response for updating the gallery item
    const patchPromise = page.waitForResponse(response =>
      response.url().includes("/items/") &&
      response.status() === 200
    );

    // Trigger onBlur by blurring the active caption input
    await page.getByTestId("item-caption-input-0").blur();

    // Wait for update request to complete
    await patchPromise;

    // Verify success banner
    await expect(page.locator("text=Item title/caption saved.")).toBeVisible();

    await page.screenshot({ path: `${artifactDir}/step-10-item-attached-customized.png` });

    // Close items editor drawer
    const closeDrawerBtn = page.getByTestId("close-drawer-button");
    await expect(closeDrawerBtn).toBeVisible();
    await closeDrawerBtn.click();
    await expect(page.getByTestId("items-drawer")).not.toBeVisible();

    // 10. Switch to Media Library Tab
    const mediaTab = page.getByTestId("tab-media");
    await expect(mediaTab).toBeVisible();
    await mediaTab.click();
    await page.screenshot({ path: `${artifactDir}/step-11-media-library-tab.png` });

    // Test Media Upload
    // Create a mock upload file
    const mockFilePath = path.join(__dirname, "mock-upload-image.png");
    fs.writeFileSync(mockFilePath, "mock-file-content-to-test-uploader");

    const fileInput = page.locator("input[type='file']");
    await fileInput.setInputFiles(mockFilePath);

    // Wait for upload success alert
    await expect(page.locator("text=Media uploaded successfully.")).toBeVisible();
    await page.screenshot({ path: `${artifactDir}/step-12-media-uploaded.png` });

    // Cleanup mock file from system
    try {
      fs.unlinkSync(mockFilePath);
    } catch (_) {}

    // Edit media asset metadata
    const newlyUploadedCard = page.locator("[data-testid^='media-card-']").first();
    await expect(newlyUploadedCard).toBeVisible();
    await newlyUploadedCard.click();

    // Edit ALT Text and Title
    await expect(page.getByTestId("media-metadata-form")).toBeVisible();
    const mediaTitleInput = page.getByTestId("media-title-input");
    const mediaAltInput = page.getByTestId("media-alt-input");
    
    await mediaTitleInput.fill("E2E Uploaded Mock Image");
    await mediaAltInput.fill("A mock image uploaded during E2E walkthrough");

    const saveMediaMetadataBtn = page.getByTestId("save-media-metadata-button");
    await expect(saveMediaMetadataBtn).toBeVisible();
    await saveMediaMetadataBtn.click();
    await expect(page.locator("text=Media asset metadata saved.")).toBeVisible();
    await page.screenshot({ path: `${artifactDir}/step-13-media-metadata-saved.png` });

    // ---------------------------------------------------------
    // Phase 3: Scene Config (Scene Builder Lite)
    // ---------------------------------------------------------
    console.log("Starting Phase 3: Scene Config...");

    // 11. Navigate to Scene Builder Lite in sidebar
    const toggleBtn2 = page.locator("button[aria-label='Toggle Navigation']");
    const isMobile2 = await toggleBtn2.isVisible();
    if (isMobile2) {
      await toggleBtn2.click();
    }
    const sceneBuilderLink = page.locator("a[href='/dashboard/scene-builder']").filter({ visible: true }).first();
    await expect(sceneBuilderLink).toBeVisible();
    await sceneBuilderLink.click();

    await expect(page.locator("h1")).toContainText("Scene Builder Lite");
    await page.screenshot({ path: `${artifactDir}/step-14-scene-builder.png` });

    // Select project Gpa The Luxury Residences if not selected (already seeded default is selected)
    // In left panel, click on Grand Living hotspot
    const grandLivingHotspotItem = page.getByTestId("hotspot-item-Grand Living");
    await expect(grandLivingHotspotItem).toBeVisible();
    await grandLivingHotspotItem.click();
    
    // Properties panel shows hotspot data
    await expect(page.locator("input[name='label']")).toHaveValue("Grand Living");

    // Modify coordinate
    await page.locator("input[name='x']").fill("2.5");
    await page.locator("input[name='y']").fill("1.8");
    await page.locator("input[name='z']").fill("-4.0");

    const saveChangesBtn = page.locator("button", { hasText: "Save Changes" });
    await expect(saveChangesBtn).toBeVisible();
    await saveChangesBtn.click();

    // Verify changes persisted
    await expect(page.locator("text=Hotspot updated successfully.")).toBeVisible();
    await page.screenshot({ path: `${artifactDir}/step-15-hotspot-updated.png` });

    // ---------------------------------------------------------
    // Phase 4: Immersive Showroom & Lead Submission
    // ---------------------------------------------------------
    console.log("Starting Phase 4: Immersive Showroom...");

    // 12. Open public showroom route
    await page.goto("/showroom/gpa-the-luxury-residences");
    await expect(page.locator("h1")).toContainText("Blueprint Neon MVP", { timeout: 30000 });
    await page.screenshot({ path: `${artifactDir}/step-16-showroom-loaded.png` });

    // 13. Verify Grand Living Hotspot is visible in the DOM
    const grandLivingButton = page.locator("button", { hasText: "Grand Living" });
    await expect(grandLivingButton).toBeVisible();

    // Click it to open overlay panel
    await grandLivingButton.dispatchEvent("click");
    
    // Check that showroom details dialog/panel opens
    const overlayDialog = page.locator("[role='dialog']");
    await expect(overlayDialog).toBeVisible();
    await expect(overlayDialog.locator("h2")).toContainText("Grand Living");
    await page.screenshot({ path: `${artifactDir}/step-17-showroom-hotspot-panel.png` });

    // 14. Scroll to/Click Concierge Request Form trigger
    const conciergeCta = page.locator("button", { hasText: "Request a private viewing" });
    await expect(conciergeCta).toBeVisible();
    await conciergeCta.dispatchEvent("click");

    await expect(page.locator("[role='dialog'] h2")).toContainText("Request an invitation");
    await page.screenshot({ path: `${artifactDir}/step-18-showroom-lead-form.png` });

    // Fill form
    await page.locator("input[placeholder='Your name']").fill("Jane Doe Demo");
    await page.locator("input[placeholder='you@example.com']").fill("jane.doe.demo@example.com");
    await page.locator("input[placeholder='+62…']").fill("+6281234567890");
    await page.locator("textarea[placeholder='Anything you would like us to know']").fill("Automated E2E walkthrough validation.");
    await page.locator("input[type='checkbox']").check();

    // Track lead submission response
    const leadPromise = page.waitForResponse(response =>
      response.url().includes("/api/public/projects/gpa-the-luxury-residences/leads") &&
      response.status() === 201
    );

    await page.locator("button[type='submit']").click();

    // Verify lead submitted
    const leadResponse = await leadPromise;
    const leadData = await leadResponse.json();
    expect(leadData.ok).toBe(true);

    // Verify success modal
    await expect(page.locator("[role='dialog'] h2")).toContainText("Thank you");
    await page.screenshot({ path: `${artifactDir}/step-19-showroom-lead-success.png` });

    // Return to showroom
    await page.locator("button", { hasText: "Return to the showroom" }).dispatchEvent("click");
    await expect(page.locator("[role='dialog']")).not.toBeVisible();

    // ---------------------------------------------------------
    // Phase 5: CRM Operations & AI Insights
    // ---------------------------------------------------------
    console.log("Starting Phase 5: CRM Operations...");

    // Log in again or navigate to Leads CRM (since cookie is already established)
    await page.goto("/dashboard/leads");
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${artifactDir}/step-20-crm-leads-list.png` });

    // Find the lead "Jane Doe Demo" and click to start inline edit
    const leadCard = page.locator("div.rounded-xl", { hasText: "Jane Doe Demo" }).first();
    await expect(leadCard).toBeVisible();

    const updateStatusBtn = leadCard.locator("button", { hasText: "Update Status" });
    await expect(updateStatusBtn).toBeVisible();
    await updateStatusBtn.click();

    // Verify inline status editor form is visible within the card
    const statusSelect = leadCard.locator("select");
    await expect(statusSelect).toBeVisible();
    await statusSelect.selectOption("CONTACTED");

    // Fill status reason
    const reasonInput = leadCard.locator("input[type='text']");
    await expect(reasonInput).toBeVisible();
    await reasonInput.fill("Contacted client via automated E2E demo workflow");

    const saveStatusBtn = leadCard.locator("button", { hasText: "Save Status" });
    await expect(saveStatusBtn).toBeVisible();
    await saveStatusBtn.click();

    // Verify status transition succeeded
    await expect(page.locator("text=Lead status updated to CONTACTED.")).toBeVisible();
    await page.screenshot({ path: `${artifactDir}/step-22-lead-status-updated.png` });

    console.log("MVP Demo Walkthrough Completed Successfully!");
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });
});
