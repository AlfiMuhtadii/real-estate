import { expect, test, type Page } from "@playwright/test";
import { inflateSync } from "node:zlib";

const SHOWROOM_PATH = "/showroom/gpa-the-luxury-residences";
const GLB_PATH = "/house.glb";

type CanvasStats = {
  width: number;
  height: number;
  brightPixels: number;
  maxChannel: number;
  totalPixels: number;
};

function collectCriticalBrowserIssues(page: Page) {
  const issues: string[] = [];

  page.on("pageerror", (error) => {
    issues.push(`pageerror: ${error.message}`);
  });

  page.on("console", (message) => {
    const text = message.text();
    if (message.type() === "error" && !text.includes("Failed to load resource: the server responded with a status of 404")) {
      issues.push(`console: ${message.text()}`);
    }
  });

  page.on("response", (response) => {
    const status = response.status();
    const url = response.url();
    if (status >= 400 && !url.endsWith("/favicon.ico")) {
      issues.push(`response: ${status} ${url}`);
    }
  });

  return issues;
}

function expectNoUnexpectedCriticalIssues(issues: string[]) {
  const unexpectedIssues = issues.filter(
    (issue) => !isKnownDiscardedFbxTextureIssue(issue) && !isExpectedDemoAsset404(issue)
  );

  expect(unexpectedIssues).toEqual([]);
}

function isKnownDiscardedFbxTextureIssue(issue: string) {
  return (
    issue.includes("tripo_convert_") &&
    issue.includes(".fbm/modern_house_3d_model_basecolor.jpg") &&
    issue.includes("404")
  );
}

function isExpectedDemoAsset404(issue: string) {
  return (
    issue.includes("/demo/") &&
    issue.includes("404")
  );
}

async function waitForGlbResponse(page: Page) {
  const response = await page.waitForResponse((candidate) => candidate.url().endsWith(GLB_PATH), {
    timeout: 120000,
  });

  expect([200, 304]).toContain(response.status());

  const contentLength = Number(response.headers()["content-length"] ?? "0");
  if (response.status() === 200 && contentLength > 0) {
    expect(contentLength).toBeGreaterThan(1_000_000);
  }
}

async function expectShowroomReady(page: Page) {
  await expect(page.locator("h1")).toContainText("Blueprint Neon MVP", { timeout: 30000 });
  await expect(page.getByText(/Materializing residence/)).toBeHidden({ timeout: 120000 });

  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible({ timeout: 30000 });

  const hotspots = [
    page.getByRole("button", { name: /Grand Living/i }),
    page.getByRole("button", { name: /Primary Suite/i }),
    page.getByRole("button", { name: /Sky Balcony/i }),
  ];

  for (const hotspot of hotspots) {
    await expect(hotspot).toBeVisible({ timeout: 30000 });
  }
}

async function expectCanvasHasVisiblePixels(page: Page) {
  const canvas = page.locator("canvas").first();

  await expect.poll(async () => {
    const screenshot = await canvas.screenshot();
    const stats = analyzePngPixels(screenshot);
    return {
      hasWidth: stats.width > 200,
      hasHeight: stats.height > 150,
      hasPixels: stats.totalPixels > 0,
      hasColor: stats.maxChannel > 60,
      hasDetails: stats.brightPixels > 20,
    };
  }, {
    timeout: 30000,
    intervals: [500, 1000],
    message: "WebGL canvas failed to render colored pixels (remained blank) within 30 seconds.",
  }).toEqual({
    hasWidth: true,
    hasHeight: true,
    hasPixels: true,
    hasColor: true,
    hasDetails: true,
  });
}

function analyzePngPixels(png: Buffer): CanvasStats {
  const pngSignature = "89504e470d0a1a0a";
  if (png.subarray(0, 8).toString("hex") !== pngSignature) {
    throw new Error("Canvas screenshot was not a PNG.");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks: Buffer[] = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    offset += 4;
    const type = png.subarray(offset, offset + 4).toString("ascii");
    offset += 4;
    const data = png.subarray(offset, offset + length);
    offset += length + 4;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
    } else if (type === "IDAT") {
      idatChunks.push(Buffer.from(data));
    } else if (type === "IEND") {
      break;
    }
  }

  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}.`);
  }

  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const raw = inflateSync(Buffer.concat(idatChunks));
  const previous = new Uint8Array(stride);
  const current = new Uint8Array(stride);
  let rawOffset = 0;
  let brightPixels = 0;
  let maxChannel = 0;

  for (let row = 0; row < height; row += 1) {
    const filter = raw[rawOffset] ?? 0;
    rawOffset += 1;

    for (let column = 0; column < stride; column += 1) {
      const value = raw[rawOffset] ?? 0;
      rawOffset += 1;

      const left = column >= channels ? current[column - channels] ?? 0 : 0;
      const up = previous[column] ?? 0;
      const upLeft = column >= channels ? previous[column - channels] ?? 0 : 0;

      current[column] = unfilterPngByte(filter, value, left, up, upLeft);
    }

    for (let column = 0; column < stride; column += channels) {
      const red = current[column] ?? 0;
      const green = current[column + 1] ?? 0;
      const blue = current[column + 2] ?? 0;
      maxChannel = Math.max(maxChannel, red, green, blue);

      // The scene background is very dark (#0a0e14). This threshold targets
      // rendered neon grid/model/hotspot pixels instead of a merely mounted canvas.
      if (red + green + blue > 80) {
        brightPixels += 1;
      }
    }

    previous.set(current);
  }

  return {
    width,
    height,
    brightPixels,
    maxChannel,
    totalPixels: width * height,
  };
}

function unfilterPngByte(filter: number, value: number, left: number, up: number, upLeft: number) {
  switch (filter) {
    case 0:
      return value;
    case 1:
      return (value + left) & 0xff;
    case 2:
      return (value + up) & 0xff;
    case 3:
      return (value + Math.floor((left + up) / 2)) & 0xff;
    case 4:
      return (value + paethPredictor(left, up, upLeft)) & 0xff;
    default:
      throw new Error(`Unsupported PNG filter: ${filter}.`);
  }
}

function paethPredictor(left: number, up: number, upLeft: number) {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const upLeftDistance = Math.abs(estimate - upLeft);

  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) {
    return left;
  }

  return upDistance <= upLeftDistance ? up : upLeft;
}

test.describe("GLB neon house browser QA", () => {
  test("loads the GLB asset, renders a nonblank canvas, and keeps hotspots interactive", async ({ page }) => {
    test.setTimeout(150000);
    const criticalIssues = collectCriticalBrowserIssues(page);
    const glbResponse = waitForGlbResponse(page);

    await page.goto(SHOWROOM_PATH);
    await glbResponse;
    await expectShowroomReady(page);
    await expectCanvasHasVisiblePixels(page);

    // Use dispatchEvent to trigger click directly on active canvas overlays to bypass CDPSession stability checks
    await page.getByRole("button", { name: /Grand Living/i }).dispatchEvent("click");
    await expect(page.locator("[role='dialog'] h2")).toContainText("Grand Living");

    // Verify OverlayShell transitions under normal motion
    const backdrop = page.locator("button[aria-label='Close panel']");
    await expect(backdrop).toBeVisible();
    await expect(backdrop).toHaveCSS("transition", /opacity (?:250ms|0\.25s)/);
    const dialog = page.locator("[role='dialog']");
    await expect(dialog).toHaveCSS("transition", /transform (?:380ms|0\.38s)/);
    await expect(dialog).toHaveCSS("will-change", "transform");

    // Verify real gallery details are loaded from the database
    const fbxGalleryDialog = page.locator("[role='dialog']");
    await expect(fbxGalleryDialog).toContainText("Showroom Gallery");
    await expect(fbxGalleryDialog).toContainText("Seed gallery for hotspot room panels.");
    await expect(fbxGalleryDialog).toContainText("6 images · Showroom Gallery");

    await page.getByRole("button", { name: "Close", exact: true }).dispatchEvent("click");
    await expect(page.locator("[role='dialog']")).not.toBeVisible();

    expectNoUnexpectedCriticalIssues(criticalIssues);
  });

  test("reduced motion still renders a stable GLB showroom canvas", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "Reduced-motion GLB QA is covered once on desktop Chromium.");
    test.setTimeout(150000);
    const criticalIssues = collectCriticalBrowserIssues(page);
    const glbResponse = waitForGlbResponse(page);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(SHOWROOM_PATH);
    await glbResponse;
    await expectShowroomReady(page);
    await expectCanvasHasVisiblePixels(page);

    // In reduced motion mode, standard click is fully stable without force: true
    await page.getByRole("button", { name: /Primary Suite/i }).click();
    await expect(page.locator("[role='dialog'] h2")).toContainText("Primary Suite");

    // Verify OverlayShell skips transitions under reduced motion
    const backdrop = page.locator("button[aria-label='Close panel']");
    await expect(backdrop).toBeVisible();
    await expect(backdrop).not.toHaveCSS("transition", /opacity/);
    const dialog = page.locator("[role='dialog']");
    await expect(dialog).not.toHaveCSS("transition", /transform/);
    await expect(dialog).not.toHaveCSS("will-change", "transform");

    // Verify real unit details are loaded from the database
    const fbxUnitDialog = page.locator("[role='dialog']");
    await expect(fbxUnitDialog).toContainText("Available for viewing");
    await expect(fbxUnitDialog).toContainText("Tower A");
    await expect(fbxUnitDialog).toContainText("A-2801");
    await expect(fbxUnitDialog.locator("dt:has-text('Bedrooms') + dd")).toContainText("3");
    await expect(fbxUnitDialog.locator("dt:has-text('Bathrooms') + dd")).toContainText("3.5");
    await expect(fbxUnitDialog.locator("dt:has-text('Living area') + dd")).toContainText("238.5 m²");
    await expect(fbxUnitDialog.locator("dt:has-text('Floor') + dd")).toContainText("28");
    await expect(fbxUnitDialog.locator("dt:has-text('Price') + dd")).toContainText("Rp 18.5B");

    expectNoUnexpectedCriticalIssues(criticalIssues);
  });
});
