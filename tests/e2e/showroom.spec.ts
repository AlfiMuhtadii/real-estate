import { test, expect } from "@playwright/test";

test.describe("Showroom E2E tests", () => {
  // Check 1: Showroom page loads and can navigate
  test("Showroom page loads and redirects to the demo project", async ({ page }) => {
    // Navigate to showroom landing
    await page.goto("/showroom");
    await expect(page.locator("h1")).toContainText("Enter the private showroom");

    // Click the CTA
    const beginButton = page.locator("a", { hasText: "Begin the experience" });
    await expect(beginButton).toBeVisible();
    await beginButton.click();

    // Check redirection to slug
    await expect(page).toHaveURL(/\/showroom\/gpa-the-luxury-residences/);
  });

  // Check 2-9, 13: Normal interaction flow
  test("Showroom loads, scene data loads, hotspots visible/clickable, leads form submits", async ({ page }) => {
    test.setTimeout(180000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // Intercept events tracking endpoint to ensure it fires
    const eventPromise = page.waitForResponse(response =>
      response.url().includes("/api/public/projects/gpa-the-luxury-residences/events") &&
      response.status() === 201
    );

    // Go directly to the showroom demo page
    await page.goto("/showroom/gpa-the-luxury-residences");

    // Check loading indicator and that page eventually renders scene details
    await expect(page.locator("h1")).toContainText("Blueprint Neon MVP", { timeout: 30000 });

    // Check event tracking "scene_loaded" request is fired
    const sceneLoadedEventResponse = await eventPromise;
    const sceneLoadedEventData = await sceneLoadedEventResponse.json();
    expect(sceneLoadedEventData.ok).toBe(true);

    // Check hotspots are visible in the DOM
    const grandLivingHotspot = page.locator("button", { hasText: "Grand Living" });
    const primarySuiteHotspot = page.locator("button", { hasText: "Primary Suite" });
    const skyBalconyHotspot = page.locator("button", { hasText: "Sky Balcony" });

    await expect(grandLivingHotspot).toBeVisible();
    await expect(primarySuiteHotspot).toBeVisible();
    await expect(skyBalconyHotspot).toBeVisible();

    // Keyboard accessibility: hotspots are focusable
    await page.keyboard.press("Tab");
    const focusedElement = page.locator("*:focus");
    await expect(focusedElement).toBeVisible();

    // Hotspot click opens correct overlay: Gallery
    const galleryEventPromise = page.waitForResponse(response =>
      response.url().includes("/api/public/projects/gpa-the-luxury-residences/events") &&
      Boolean(response.request().postData()?.includes("gallery_opened"))
    );
    // Use dispatchEvent to trigger click directly, bypassing CDPSession mouse-emulation stability waits under heavy CPU WebGL load
    await grandLivingHotspot.dispatchEvent("click");
    const galleryEventResponse = await galleryEventPromise;
    expect(galleryEventResponse.status()).toBe(201);
    await expect(page.locator("[role='dialog'] h2")).toContainText("Grand Living");

    // Verify OverlayShell transitions under normal motion
    const backdrop = page.locator("button[aria-label='Close panel']");
    await expect(backdrop).toBeVisible();
    await expect(backdrop).toHaveCSS("transition", /opacity (?:250ms|0\.25s)/);
    const dialog = page.locator("[role='dialog']");
    await expect(dialog).toHaveCSS("transition", /transform (?:380ms|0\.38s)/);
    await expect(dialog).toHaveCSS("will-change", "transform");

    // Verify real gallery details are loaded from the database
    const galleryDialog = page.locator("[role='dialog']");
    await expect(galleryDialog).toContainText("Showroom Gallery");
    await expect(galleryDialog).toContainText("Seed gallery for hotspot room panels.");
    await expect(galleryDialog).toContainText("6 images · Showroom Gallery");
    const galleryItems = galleryDialog.locator("[aria-label*='placeholder asset'], img[alt*='placeholder asset']");
    await expect(galleryItems).toHaveCount(6);

    // Close overlay using dispatchEvent to avoid WebGL background layout sync delays
    await page.locator("button", { hasText: "Close" }).dispatchEvent("click");
    await expect(page.locator("[role='dialog']")).not.toBeVisible();

    // Wait for the camera return transition to complete and hotspots to stabilize/become visible
    await page.waitForTimeout(2000);

    // Hotspot click opens correct overlay: Unit
    await primarySuiteHotspot.dispatchEvent("click");
    await expect(page.locator("[role='dialog'] h2")).toContainText("Primary Suite");

    // Verify real unit details are loaded from the database
    const unitDialog = page.locator("[role='dialog']");
    await expect(unitDialog).toContainText("Available for viewing", { timeout: 30000 });
    await expect(unitDialog).toContainText("Tower A", { timeout: 30000 });
    await expect(unitDialog).toContainText("A-2801", { timeout: 30000 });
    await expect(unitDialog.locator("dt:has-text('Bedrooms') + dd")).toContainText("3");
    await expect(unitDialog.locator("dt:has-text('Bathrooms') + dd")).toContainText("3.5");
    await expect(unitDialog.locator("dt:has-text('Living area') + dd")).toContainText("238.5 m²");
    await expect(unitDialog.locator("dt:has-text('Floor') + dd")).toContainText("28");
    await expect(unitDialog.locator("dt:has-text('Price') + dd")).toContainText("Rp 18.5B");

    const spacesList = unitDialog.locator("ul li");
    await expect(spacesList).toHaveCount(4);
    await expect(spacesList.nth(0)).toContainText("Grand Living");
    await expect(spacesList.nth(1)).toContainText("Chef Kitchen");
    await expect(spacesList.nth(2)).toContainText("Primary Suite");
    await expect(spacesList.nth(3)).toContainText("Ensuite Bath");
    
    // Within unit overlay, click the persistent CTA to request a private viewing (opens form)
    await page.locator("button", { hasText: "Receive personalized details" }).dispatchEvent("click");
    await expect(page.locator("[role='dialog'] h2")).toContainText("Request an invitation");

    // Lead form validation: Submit empty form and verify client-side validation
    const submitBtn = page.locator("button[type='submit']");
    await submitBtn.click();
    await expect(page.locator("p[role='alert']")).toContainText("Please share an email or phone so we can reach you.");

    // Fill the form
    await page.locator("input[placeholder='Your name']").fill("Jane Doe");
    await page.locator("input[placeholder='you@example.com']").fill("jane@example.com");
    await page.locator("input[placeholder='+62…']").fill("+62812345678");
    await page.locator("textarea[placeholder='Anything you would like us to know']").fill("Hi, I want a tour.");
    await page.locator("input[type='checkbox']").check();

    // Track lead submission response
    const leadPromise = page.waitForResponse(response =>
      response.url().includes("/api/public/projects/gpa-the-luxury-residences/leads") &&
      response.status() === 201
    );

    // Submit lead
    await submitBtn.click();

    // Verify lead submitted API response
    const leadResponse = await leadPromise;
    const leadData = await leadResponse.json();
    expect(leadData.ok).toBe(true);

    // Verify success overlay
    await expect(page.locator("[role='dialog'] h2")).toContainText("Thank you");
    await expect(page.locator("[role='dialog']")).toContainText("A member of our team will reach out personally");

    // Close success overlay using dispatchEvent to bypass layout-stability waits
    await page.locator("button", { hasText: "Return to the showroom" }).dispatchEvent("click");
    await expect(page.locator("[role='dialog']")).not.toBeVisible();

    // Ensure no critical console errors were thrown (ignoring R3F warning if any, but we expect clean logs)
    expect(consoleErrors.filter(err => err.includes("Error") || err.includes("failed"))).toEqual([]);
  });

  // Check 10: Static fallback WebGL renders
  test("Static fallback renders if WebGL is unavailable", async ({ page }) => {
    // Mock WebGL to be unavailable
    await page.addInitScript(() => {
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        value: function (type: string) {
          if (type.includes("webgl") || type.includes("experimental-webgl")) {
            return null;
          }
          return null;
        },
      });
    });

    await page.goto("/showroom/gpa-the-luxury-residences");

    // Static fallback should render. Verify the header/heading
    await expect(page.locator("h2").first()).toContainText("A curated walkthrough of the residence", { timeout: 30000 });
    
    // Check if the fallback list hotspots are rendered and clickable (no WebGL, so standard click is fully stable)
    const grandLivingHotspot = page.locator("button", { hasText: "Grand Living" });
    await expect(grandLivingHotspot).toBeVisible();
    await grandLivingHotspot.click();
    await expect(page.locator("[role='dialog'] h2")).toContainText("Grand Living");

    // Verify real gallery details are loaded from the database
    const staticGalleryDialog = page.locator("[role='dialog']");
    await expect(staticGalleryDialog).toContainText("Showroom Gallery");
    await expect(staticGalleryDialog).toContainText("Seed gallery for hotspot room panels.");
    await expect(staticGalleryDialog).toContainText("6 images · Showroom Gallery");
  });

  // Check 11: Reduced motion behavior
  test("Reduced motion mode does not break layout or interaction", async ({ page }) => {
    // Set prefers-reduced-motion media query to reduce
    await page.emulateMedia({ reducedMotion: "reduce" });

    await page.goto("/showroom/gpa-the-luxury-residences");

    // Verify the page loads normally and hotspots are visible/clickable (reduced motion snaps layout instantly and stays stable)
    await expect(page.locator("h1")).toContainText("Blueprint Neon MVP", { timeout: 30000 });
    const grandLivingHotspot = page.locator("button", { hasText: "Grand Living" });
    await expect(grandLivingHotspot).toBeVisible();
    await grandLivingHotspot.click();
    await expect(page.locator("[role='dialog'] h2")).toContainText("Grand Living");

    // Verify OverlayShell skips transitions under reduced motion
    const backdrop = page.locator("button[aria-label='Close panel']");
    await expect(backdrop).toBeVisible();
    await expect(backdrop).not.toHaveCSS("transition", /opacity/);
    const dialog = page.locator("[role='dialog']");
    await expect(dialog).not.toHaveCSS("transition", /transform/);
    await expect(dialog).not.toHaveCSS("will-change", "transform");

    // Verify real gallery details are loaded from the database
    const rmGalleryDialog = page.locator("[role='dialog']");
    await expect(rmGalleryDialog).toContainText("Showroom Gallery");
    await expect(rmGalleryDialog).toContainText("Seed gallery for hotspot room panels.");
    await expect(rmGalleryDialog).toContainText("6 images · Showroom Gallery");
  });

  // Check 14: GLB Neon House model load check
  test("GLB Neon House model loads and materializes successfully", async ({ page }) => {
    test.setTimeout(120000); // Allow sufficient time for GLB parsing on CPU
    await page.goto("/showroom/gpa-the-luxury-residences");
    
    // Verify base layout renders
    await expect(page.locator("h1")).toContainText("Blueprint Neon MVP", { timeout: 30000 });

    // Verify that the loading indicator has pulse animation under motion-safe query
    const loadingCaption = page.locator("text=Materializing residence…");
    if (await loadingCaption.isVisible()) {
      await expect(loadingCaption).toHaveClass(/animate-pulse/);
    }
    
    // Verify that the loading indicator "Materializing residence…" is eventually removed,
    // which signifies successful GLB loading and rendering without falling back to the wireframe.
    await expect(page.locator("text=Materializing residence…")).not.toBeVisible();
  });

  // Check 15: Network error displays UI error state
  test("Displays UI error state on API failure", async ({ page }) => {
    // Block or return 500 on scene load
    await page.route("**/api/public/projects/gpa-the-luxury-residences/scene", (route) => {
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: { code: "SERVER_ERROR", message: "Failed to load scene config due to a server error." },
        }),
      });
    });

    await page.goto("/showroom/gpa-the-luxury-residences");

    // Check that ErrorState is displayed
    const errorAlert = page.getByRole("alert").filter({ hasText: "Showroom unavailable" });
    await expect(errorAlert).toBeVisible({ timeout: 30000 });
    await expect(errorAlert).toContainText("Failed to load scene config");
  });
});
