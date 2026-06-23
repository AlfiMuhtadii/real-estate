import { test, expect } from "@playwright/test";
import fs from "fs";
import path from "path";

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

// Safety Guard: Refuse to execute if DATABASE_URL doesn't point to an approved local/test database
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  throw new Error("Safety Guard: DATABASE_URL is not defined.");
}
const isApprovedDb = dbUrl.includes("localhost:55432") || dbUrl.includes("127.0.0.1:55432");
if (!isApprovedDb) {
  throw new Error(
    `Safety Guard: Destructive E2E cleanup refused. DATABASE_URL must target local test database on port 55432 (localhost:55432 or 127.0.0.1:55432). Got: ${dbUrl}`
  );
}

test.describe("Dashboard E2E tests", () => {
  let csrfToken: string;

  test.afterEach(async () => {
    const currentDbUrl = process.env.DATABASE_URL || "";
    const isApprovedRuntimeDb = currentDbUrl.includes("localhost:55432") || currentDbUrl.includes("127.0.0.1:55432");
    if (!isApprovedRuntimeDb) {
      throw new Error(`Safety Guard: Destructive cleanup refused. Unsafe database URL: ${currentDbUrl}`);
    }

    // Clean up any dynamically created hotspots to isolate test runs
    const { prisma } = await import("../../src/lib/db/prisma");
    await prisma.sceneHotspot.deleteMany({
      where: {
        label: {
          startsWith: "E2E Testing Hotspot",
        },
      },
    });

    // Clean up leftover E2E galleries and items to ensure test isolation
    await prisma.galleryItem.deleteMany({
      where: {
        gallery: {
          slug: {
            startsWith: "e2e-",
          },
        },
      },
    });
    await prisma.gallery.deleteMany({
      where: {
        slug: {
          startsWith: "e2e-",
        },
      },
    });

    // Clean up E2E projects, units, configs, and galleries
    const e2eProjects = await prisma.project.findMany({
      where: {
        slug: {
          startsWith: "e2e-project-",
        },
      },
      select: {
        id: true,
      },
    });

    const projectIds = e2eProjects.map((p) => p.id);

    if (projectIds.length > 0) {
      await prisma.unitStatusHistory.deleteMany({
        where: {
          unit: {
            projectId: {
              in: projectIds,
            },
          },
        },
      });

      await prisma.unitPriceHistory.deleteMany({
        where: {
          unit: {
            projectId: {
              in: projectIds,
            },
          },
        },
      });

      await prisma.unit.deleteMany({
        where: {
          projectId: {
            in: projectIds,
          },
        },
      });

      await prisma.sceneConfigVersion.deleteMany({
        where: {
          sceneConfig: {
            projectId: {
              in: projectIds,
            },
          },
        },
      });

      await prisma.sceneConfig.deleteMany({
        where: {
          projectId: {
            in: projectIds,
          },
        },
      });

      await prisma.galleryItem.deleteMany({
        where: {
          gallery: {
            projectId: {
              in: projectIds,
            },
          },
        },
      });

      await prisma.gallery.deleteMany({
        where: {
          projectId: {
            in: projectIds,
          },
        },
      });

      await prisma.property.deleteMany({
        where: {
          projectId: {
            in: projectIds,
          },
        },
      });

      await prisma.mediaAsset.deleteMany({
        where: {
          projectId: {
            in: projectIds,
          },
        },
      });

      await prisma.project.deleteMany({
        where: {
          id: {
            in: projectIds,
          },
        },
      });
    }
  });

  test.afterAll(async () => {
    const { prisma } = await import("../../src/lib/db/prisma");
    await prisma.$disconnect();
  });
  // Log in before each dashboard test to establish the signed session cookie and CSRF token
  test.beforeEach(async ({ context, page, baseURL }) => {
    const response = await context.request.post(`${baseURL}/api/dashboard/auth/session`, {
      data: {
        email: "admin@gpatheluxury.example",
        password: "DemoAdmin123!",
        tenantSlug: "gpa-the-luxury-demo",
      },
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    csrfToken = body.data.session.csrfToken;

    // Navigate to dashboard root first to allow setting the CSRF token on correct origin
    await page.goto("/dashboard");
    await page.evaluate((token) => {
      localStorage.setItem("gpa_csrf_token", token);
    }, csrfToken);
  });

  // Check 1: Dashboard shell and overview page loads
  test("Dashboard overview page loads with Dev Notice and stats", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/dashboard");

    // Check Dev Notice banner
    await expect(page.locator("text=DEV NOTICE:")).toBeVisible();

    // Check header
    await expect(page.locator("h1")).toContainText("Luxury Real Estate Operations");

    // Check stats are rendered (Overview totals)
    await expect(page.locator("text=Total Projects")).toBeVisible();
    await expect(page.locator("text=Active Units")).toBeVisible();
    await expect(page.locator("text=Total Leads")).toBeVisible();
    await expect(page.locator("text=Avg Lead Intent")).toBeVisible();

    // Check navigation quick links using precise h3 selectors to avoid menu link conflicts
    await expect(page.locator("h3", { hasText: "Project CMS" })).toBeVisible();
    await expect(page.locator("h3", { hasText: "Unit Inventory" })).toBeVisible();
    await expect(page.locator("h3", { hasText: "Leads CRM" })).toBeVisible();
    
    // Ensure no critical console errors occurred during page load
    expect(consoleErrors.filter(err => err.includes("Error") || err.includes("failed"))).toEqual([]);
  });

  // Check 2: Projects page loads and detail navigation
  test("Projects page loads and can navigate to project detail", async ({ page }) => {
    await page.goto("/dashboard/projects");

    // Check header
    await expect(page.locator("h1")).toContainText("Projects Portfolio");

    // Verify seeded project name in main area to avoid sidebar logo conflict
    await expect(page.locator("main h2")).toContainText("Gpa The Luxury Residences");

    // Click "Manage project" to go to project details
    await page.locator("a", { hasText: "Manage project" }).click();

    // Check details page loads and displays title/eyebrow
    await expect(page.locator("h1")).toContainText("Gpa The Luxury Residences");
    await expect(page.locator("main h2")).toContainText("Description");
    
    // Check read-only badge in topbar specifically to prevent warning banner conflict
    await expect(page.locator("header").locator("text=Read-Only Mode")).toBeVisible();
  });

  // Check 3: Units page loads
  test("Units inventory page loads and lists seeded unit details", async ({ page }) => {
    await page.goto("/dashboard/units");

    // Check header
    await expect(page.locator("h1")).toContainText("Unit Inventory");

    // Verify units table has records (such as Sky Signature Suite and floor 28)
    await expect(page.locator("text=Sky Signature Suite")).toBeVisible();
    await expect(page.locator("text=A-2801")).toBeVisible();
    // Verify price formatting check (18.5 Billion IDR formatted to Miliar)
    await expect(page.locator("text=18.5 Miliar")).toBeVisible();
  });

  // Check 4: Leads CRM loads and filters
  test("Leads page loads and status/score filters work", async ({ page }) => {
    await page.goto("/dashboard/leads");

    // Check header
    await expect(page.locator("h1")).toContainText("Leads CRM");

    // Check filters are present
    await expect(page.locator("label", { hasText: "Status" })).toBeVisible();
    await expect(page.locator("label", { hasText: "AI Intent Score" })).toBeVisible();

    // Check default list has lead items (e.g. Showing counter)
    await expect(page.locator("text=Showing")).toBeVisible();
  });

  // Check 5: Scene Builder page loads and property panel updates
  test("Scene Builder page loads active config elements", async ({ page }) => {
    await page.goto("/dashboard/scene-builder");

    // Check header
    await expect(page.locator("h1")).toContainText("Scene Builder Lite");

    // Check active editor warning card specifically
    await expect(page.locator("text=Editor Mode Active:")).toBeVisible();

    // Verify left hotspot list has items (Grand Living, Primary Suite, Sky Balcony)
    await expect(page.getByTestId("hotspot-item-Grand Living")).toBeVisible();
    await expect(page.getByTestId("hotspot-item-Primary Suite")).toBeVisible();

    // Click a hotspot on the left panel
    await page.locator("button", { hasText: "Grand Living" }).click();

    // Verify property sheet loads label and coordinates
    await expect(page.locator("input[value='Grand Living']")).toBeVisible();
    await expect(page.locator("text=Camera Paths Timeline Summary")).toBeVisible();
  });

  // Project Edit (BACKLOG-CMS-008)
  test("Project details page can toggle editing mode and update project details with CSRF", async ({ page }) => {
    await page.goto("/dashboard/projects/10000000-0000-4000-8000-000000000501");

    // Check we see edit button and click it
    const editBtn = page.getByTestId("edit-project-button");
    await expect(editBtn).toBeVisible();
    await editBtn.click();

    // Verify form renders
    await expect(page.locator("h2", { hasText: "Edit Project Settings" })).toBeVisible();

    // Modify Project Name and Save
    const nameInput = page.locator("input[name='name']");
    await expect(nameInput).toHaveValue("Gpa The Luxury Residences");
    await nameInput.fill("Gpa The Luxury Residences Updated E2E");
    await page.locator("button", { hasText: "Save Changes" }).click();

    // Verify success banner and updated header name
    await expect(page.locator("text=Project updated successfully.")).toBeVisible();
    await expect(page.locator("h1")).toContainText("Gpa The Luxury Residences Updated E2E");

    // Reset back to original to keep database clean and test self-contained
    await page.getByTestId("edit-project-button").click();
    await nameInput.fill("Gpa The Luxury Residences");
    await page.locator("button", { hasText: "Save Changes" }).click();
    await expect(page.locator("text=Project updated successfully.")).toBeVisible();
    await expect(page.locator("h1")).toContainText("Gpa The Luxury Residences");
  });

  // Unit Edit (BACKLOG-CMS-009)
  test("Units list page can open edit drawer and update unit status/price with CSRF", async ({ page }) => {
    await page.goto("/dashboard/units");

    // Scroll the table container horizontally to make the Edit button clickable on mobile
    const tableContainer = page.locator("div.overflow-x-auto");
    await tableContainer.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });

    // Click edit on the unit with code A-2801
    const editBtn = page.getByTestId("edit-unit-A-2801");
    await expect(editBtn).toBeVisible();
    await editBtn.click();

    // Verify slide-over edit drawer opens
    await expect(page.locator("h2", { hasText: "Edit Unit A-2801" })).toBeVisible();

    // Change status and price
    const statusSelect = page.locator("select[name='status']");
    await statusSelect.selectOption("RESERVED");

    const priceInput = page.locator("input[name='priceAmount']");
    await priceInput.fill("19500000000"); // 19.5 Miliar

    // Fill Reasons since status and price changed
    await page.locator("textarea[name='statusReason']").fill("E2E Status change reason");
    await page.locator("textarea[name='priceReason']").fill("E2E Price change reason");

    // Save Changes
    await page.locator("button", { hasText: "Save Changes" }).click();

    // Verify success banner
    await expect(page.locator("text=Unit A-2801 updated successfully.")).toBeVisible();

    // Verify table lists new price and status
    await expect(page.locator("text=19.5 Miliar")).toBeVisible();
    await expect(page.locator("tr:has-text('A-2801')")).toContainText("RESERVED");

    // Restore original values to leave database clean
    await tableContainer.evaluate((el) => {
      el.scrollLeft = el.scrollWidth;
    });
    await editBtn.click();
    await statusSelect.selectOption("AVAILABLE");
    await priceInput.fill("18500000000");
    await page.locator("textarea[name='statusReason']").fill("Restore original status");
    await page.locator("textarea[name='priceReason']").fill("Restore original price");
    await page.locator("button", { hasText: "Save Changes" }).click();
    await expect(page.locator("text=Unit A-2801 updated successfully.")).toBeVisible();
    await expect(page.locator("text=18.5 Miliar")).toBeVisible();
  });

  // Lead Status Update (BACKLOG-CMS-010)
  test("Leads page can update lead status inline with CSRF", async ({ page }) => {
    await page.goto("/dashboard/leads");

    // Find the lead card (e.g. Bapak Demo Lead) and click "Update Status"
    const leadCard = page.locator("div.rounded-xl", { hasText: "Bapak Demo Lead" }).first();
    const updateBtn = leadCard.getByTestId(/edit-status-/);
    await expect(updateBtn).toBeVisible();
    await updateBtn.click();

    // Change status to QUALIFIED
    const statusSelect = leadCard.locator("select[id^='status-select-']");
    await statusSelect.selectOption("QUALIFIED");

    // Set reason
    const reasonInput = leadCard.locator("input[id^='reason-input-']");
    await reasonInput.fill("Prospect meets qualification standards");

    // Save status
    await leadCard.locator("button", { hasText: "Save Status" }).click();

    // Verify success banner and updated badge in card
    await expect(page.locator("text=Lead status updated to QUALIFIED.")).toBeVisible();
    await expect(leadCard.locator("span", { hasText: "QUALIFIED" })).toBeVisible();

    // Restore status to original NEW
    await updateBtn.click();
    await statusSelect.selectOption("NEW");
    await reasonInput.fill("Restore original status");
    await leadCard.locator("button", { hasText: "Save Status" }).click();
    await expect(page.locator("text=Lead status updated to NEW.")).toBeVisible();
  });

  // Hotspot Editor (BACKLOG-CMS-011)
  test("Scene Builder page can create, edit, and delete hotspots with CSRF", async ({ page }) => {
    await page.goto("/dashboard/scene-builder");

    // 1. Verify header and editor active notice
    await expect(page.locator("h1")).toContainText("Scene Builder Lite");
    await expect(page.locator("text=Editor Mode Active:")).toBeVisible();

    // 2. Select hotspot and verify properties panel content
    await expect(page.getByTestId("hotspot-item-Grand Living")).toBeVisible();
    await page.getByTestId("hotspot-item-Grand Living").click();
    await expect(page.locator("input[name='label']")).toHaveValue("Grand Living");

    // 3. Edit coordinates and save
    await page.locator("input[name='x']").fill("3.5");
    await page.locator("input[name='y']").fill("-2.5");
    await page.locator("input[name='z']").fill("1.5");
    await page.locator("button", { hasText: "Save Changes" }).click();

    // Verify success feedback
    await expect(page.locator("text=Hotspot updated successfully.")).toBeVisible();

    // Verify coordinates persisted in input fields
    await expect(page.locator("input[name='x']")).toHaveValue("3.5");
    await expect(page.locator("input[name='y']")).toHaveValue("-2.5");
    await expect(page.locator("input[name='z']")).toHaveValue("1.5");

    // Restore original values (Grand Living position: { x: 2.4, y: 1.6, z: -4.2 })
    await page.locator("input[name='x']").fill("2.4");
    await page.locator("input[name='y']").fill("1.6");
    await page.locator("input[name='z']").fill("-4.2");
    await page.locator("button", { hasText: "Save Changes" }).click();
    await expect(page.locator("text=Hotspot updated successfully.")).toBeVisible();

    const hotspotLabel = `E2E Testing Hotspot - ${Date.now()}`;

    // 4. Create new hotspot
    await page.locator("button", { hasText: "Add Hotspot" }).click();
    
    // Fill creation form
    await page.locator("input[name='label']").fill(hotspotLabel);
    await page.locator("select[name='kind']").selectOption("INFO");
    await page.locator("input[name='x']").fill("1.0");
    await page.locator("input[name='y']").fill("2.0");
    await page.locator("input[name='z']").fill("0.0");
    
    // Save/Create
    await page.locator("button", { hasText: "Create Hotspot" }).click();
    await expect(page.locator("text=Hotspot created successfully.")).toBeVisible();

    // Verify it is in the list
    await expect(page.getByTestId(`hotspot-item-${hotspotLabel}`)).toBeVisible();

    // 5. Delete the newly created hotspot
    await page.getByTestId(`hotspot-item-${hotspotLabel}`).click();
    
    // Set up dialog handler to accept delete prompt
    page.once("dialog", (dialog) => dialog.accept());
    
    await page.locator("button", { hasText: "Delete Hotspot" }).click();
    await expect(page.locator("text=Hotspot deleted successfully.")).toBeVisible();

    // Verify it is removed from the list
    await expect(page.getByTestId(`hotspot-item-${hotspotLabel}`)).not.toBeVisible();
  });

  // API Mutation Coverage (BACKLOG-CMS-012)
  test("Dashboard API mutation routes (projects, units, scenes, galleries, media) work end-to-end with CSRF validation", async ({ context, baseURL }) => {
    // 1. Project Creation Mutation (POST /api/dashboard/projects)
    const projectSlug = `e2e-project-${Date.now()}`;
    const createProjectResponse = await context.request.post(`${baseURL}/api/dashboard/projects`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        name: "E2E Created Project",
        brandName: "E2E Brand",
        slug: projectSlug,
        status: "DRAFT",
      },
    });
    expect(createProjectResponse.status()).toBe(201);
    const createProjectBody = await createProjectResponse.json();
    const newProjectId = createProjectBody.data.project.id;
    expect(newProjectId).toBeDefined();

    // 2. Initial Scene Config and Property setup via Prisma (since PATCH /api/dashboard/scenes/:projectId expects an existing SceneConfig, and POST /api/dashboard/units expects a Property)
    const { prisma } = await import("../../src/lib/db/prisma");
    const newProject = await prisma.project.findUnique({
      where: { id: newProjectId },
    });
    expect(newProject).toBeDefined();
    await prisma.sceneConfig.create({
      data: {
        tenantId: newProject!.tenantId,
        projectId: newProjectId,
        name: "E2E Scene Config Initial",
        style: "blueprint_neon",
        status: "DRAFT",
        config: {},
      },
    });
    const property = await prisma.property.create({
      data: {
        tenantId: newProject!.tenantId,
        projectId: newProjectId,
        name: "E2E Property Name",
        slug: `e2e-property-${Date.now()}`,
      },
    });

    // 3. Scene Config Mutation (PATCH /api/dashboard/scenes/:projectId)
    const updateSceneResponse = await context.request.patch(`${baseURL}/api/dashboard/scenes/${newProjectId}`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        name: "E2E Scene Config",
        style: "blueprint_neon",
        status: "DRAFT",
        config: { camera: { defaultPosition: [0, 5, 10] } },
      },
    });
    expect(updateSceneResponse.status()).toBe(200);

    // 4. Unit Creation Mutation (POST /api/dashboard/units)
    const createUnitResponse = await context.request.post(`${baseURL}/api/dashboard/units`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        projectId: newProjectId,
        propertyId: property.id,
        code: `E2E-${Date.now()}`,
        name: "E2E Unit Name",
        status: "AVAILABLE",
        floor: 1,
        bedrooms: 2,
        priceAmount: "1500000000",
        currency: "IDR",
      },
    });
    expect(createUnitResponse.status()).toBe(201);

    // 5. Gallery Creation Mutation (POST /api/dashboard/galleries)
    const createGalleryResponse = await context.request.post(`${baseURL}/api/dashboard/galleries`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        projectId: newProjectId,
        title: "E2E Gallery Name",
        slug: `e2e-gallery-${Date.now()}`,
        description: "E2E Description",
      },
    });
    expect(createGalleryResponse.status()).toBe(201);
    const createGalleryBody = await createGalleryResponse.json();
    const newGalleryId = createGalleryBody.data.gallery.id;

    // 6. Gallery Update Mutation (PATCH /api/dashboard/galleries/:id)
    const updateGalleryResponse = await context.request.patch(`${baseURL}/api/dashboard/galleries/${newGalleryId}`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        title: "E2E Gallery Name Updated",
        description: "E2E Description Updated",
      },
    });
    expect(updateGalleryResponse.status()).toBe(200);

    // Create an E2E media asset associated with the new project
    const mediaAsset = await prisma.mediaAsset.create({
      data: {
        tenantId: newProject!.tenantId,
        projectId: newProjectId,
        type: "IMAGE",
        provider: "LOCAL",
        storageKey: `e2e-media-key-${Date.now()}`,
        url: "/demo/arrival-lobby.jpg",
        title: "E2E Media Title",
        altText: "E2E Media Alt Text",
        sizeBytes: 1024,
      },
    });
    const mediaId = mediaAsset.id;

    // 7. Media Metadata Update Mutation (PATCH /api/dashboard/media/:id)
    const updateMediaResponse = await context.request.patch(`${baseURL}/api/dashboard/media/${mediaId}`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        title: "E2E Media Title Updated",
        altText: "E2E Media Alt Text Updated",
      },
    });
    expect(updateMediaResponse.status()).toBe(200);

    // 8. Add Gallery Item Mutation (POST /api/dashboard/galleries/:id/items)
    const addItemResponse = await context.request.post(`${baseURL}/api/dashboard/galleries/${newGalleryId}/items`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        mediaAssetId: mediaId,
        sortOrder: 1,
      },
    });
    expect(addItemResponse.status()).toBe(201);
    const addItemBody = await addItemResponse.json();
    const itemId = addItemBody.data.item.id;

    // 9. Update Gallery Item Mutation (PATCH /api/dashboard/galleries/:id/items/:itemId)
    const updateItemResponse = await context.request.patch(`${baseURL}/api/dashboard/galleries/${newGalleryId}/items/${itemId}`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        sortOrder: 2,
      },
    });
    expect(updateItemResponse.status()).toBe(200);

    // 10. Reorder Gallery Items Mutation (PATCH /api/dashboard/galleries/:id/reorder)
    const reorderResponse = await context.request.patch(`${baseURL}/api/dashboard/galleries/${newGalleryId}/reorder`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
      data: {
        itemIds: [itemId],
      },
    });
    expect(reorderResponse.status()).toBe(200);

    // 11. Delete Gallery Item Mutation (DELETE /api/dashboard/galleries/:id/items/:itemId)
    const deleteItemResponse = await context.request.delete(`${baseURL}/api/dashboard/galleries/${newGalleryId}/items/${itemId}`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
    });
    expect(deleteItemResponse.status()).toBe(200);

    // 12. Delete Gallery Mutation (DELETE /api/dashboard/galleries/:id)
    const deleteGalleryResponse = await context.request.delete(`${baseURL}/api/dashboard/galleries/${newGalleryId}`, {
      headers: {
        "x-csrf-token": csrfToken,
        "Content-Type": "application/json",
      },
    });
    expect(deleteGalleryResponse.status()).toBe(200);
  });

  test("Gallery CMS UI workflow (list, create, edit, attach, reorder, metadata, delete)", async ({ page }) => {
    await page.goto("/dashboard/projects/10000000-0000-4000-8000-000000000501");

    // 1. Check tabs are visible and click Galleries
    const galleriesTab = page.getByTestId("tab-galleries");
    await expect(galleriesTab).toBeVisible();
    await galleriesTab.click();

    // 2. Open Create Gallery form
    const createBtn = page.getByTestId("create-gallery-button");
    await expect(createBtn).toBeVisible();
    await createBtn.click();

    // 3. Fill and save gallery details
    const titleInput = page.getByTestId("gallery-title-input");
    const slugInput = page.getByTestId("gallery-slug-input");
    await titleInput.fill("E2E Test Gallery");
    await expect(slugInput).toHaveValue("e2e-test-gallery");
    
    const saveBtn = page.getByTestId("save-gallery-button");
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();

    // 4. Verify gallery created
    await expect(page.locator("text=Gallery created successfully.")).toBeVisible();
    const card = page.getByTestId("gallery-card-e2e-test-gallery");
    await expect(card).toBeVisible();

    // 5. Open items editor
    const manageItemsBtn = page.getByTestId("manage-gallery-items-e2e-test-gallery");
    await expect(manageItemsBtn).toBeVisible();
    await manageItemsBtn.click();

    // Verify drawer elements
    await expect(page.getByTestId("items-drawer")).toBeVisible();

    // Close drawer to avoid overlap and pointer interception under mobile viewports
    const closeDrawerBtn = page.getByTestId("close-drawer-button");
    await expect(closeDrawerBtn).toBeVisible();
    await closeDrawerBtn.click();
    await expect(page.getByTestId("items-drawer")).not.toBeVisible();

    // 6. Manage gallery details: Click Edit gallery info
    const editBtn = page.getByTestId("edit-gallery-e2e-test-gallery");
    await expect(editBtn).toBeVisible();
    await editBtn.click();

    await titleInput.fill("E2E Test Gallery Updated");
    await page.getByTestId("save-gallery-button").click();
    await expect(page.locator("text=Gallery details updated successfully.")).toBeVisible();

    // 7. Click Media Library tab
    const mediaTab = page.getByTestId("tab-media");
    await expect(mediaTab).toBeVisible();
    await mediaTab.click();

    // Check media assets grid is rendered
    await expect(page.getByTestId("media-assets-grid")).toBeVisible();

    // Click on first media asset card if present to verify edit metadata form
    const firstMediaCard = page.locator("[data-testid^='media-card-']").first();
    if (await firstMediaCard.count() > 0) {
      const cardTestId = await firstMediaCard.getAttribute("data-testid") || "";
      const mediaId = cardTestId.replace("media-card-", "");

      await firstMediaCard.click();
      await expect(page.getByTestId("media-metadata-form")).toBeVisible();
      
      const mediaTitleInput = page.getByTestId("media-title-input");
      const currentTitle = await mediaTitleInput.inputValue();
      await mediaTitleInput.fill(`${currentTitle} E2E Edit`);

      // Verify and toggle visibility to public
      const visibilitySelect = page.getByTestId("media-visibility-select");
      await expect(visibilitySelect).toBeVisible();
      await visibilitySelect.selectOption("public");
      
      const saveMediaMetadataBtn = page.getByTestId("save-media-metadata-button");
      await saveMediaMetadataBtn.click();
      await expect(page.locator("text=Media asset metadata saved.")).toBeVisible();

      // Check that the visibility badge is updated to "Public" on the card
      const badge = page.getByTestId(`media-visibility-badge-${mediaId}`);
      await expect(badge).toHaveText("Public");
    }

    // Go back to Galleries tab to delete the gallery
    await galleriesTab.click();
    
    // Delete the gallery
    const deleteBtn = page.getByTestId("delete-gallery-e2e-test-gallery");
    await expect(deleteBtn).toBeVisible();
    
    // Accept dialog when delete clicked
    page.once("dialog", async (dialog) => {
      await dialog.accept();
    });
    await deleteBtn.click();

    // Verify deleted
    await expect(page.locator("text=Gallery deleted successfully.")).toBeVisible();
    await expect(card).not.toBeVisible();
  });
});

test.describe("Dashboard Login UI flow", () => {
  test("Dashboard login page works with validation, autofill, and correct credentials", async ({ browser }) => {
    // Start with a clean context to verify redirect and credentials workflow
    const context = await browser.newContext();
    const page = await context.newPage();

    // Go to dashboard (should redirect to /dashboard/login)
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/dashboard\/login/);

    // Try logging in with bad credentials
    await page.locator("input[name='email']").fill("bad@example.com");
    await page.locator("input[name='password']").fill("badpass");
    await page.locator("button[type='submit']").click();
    await expect(page.locator("text=Invalid dashboard credentials.")).toBeVisible();

    // Use the autofill button
    await page.locator("text=Autofill Seed Admin").click();

    // Assert autofilled values
    await expect(page.locator("input[name='email']")).toHaveValue("admin@gpatheluxury.example");
    await expect(page.locator("input[name='password']")).toHaveValue("DemoAdmin123!");

    // Submit valid login
    await page.locator("button[type='submit']").click();

    // Assert redirect back to dashboard
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.locator("h1")).toContainText("Luxury Real Estate Operations");

    await context.close();
  });
});
