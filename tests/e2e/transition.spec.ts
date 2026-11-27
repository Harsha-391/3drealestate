import { expect, test, type Page } from "@playwright/test";

// Transition and fallback behaviour is device-independent; desktop Chromium and WebKit cover it.
test.beforeEach(({}, info) => test.skip(info.project.name === "iphone" || info.project.name === "android", "desktop engines"));

const tourHeading = (page: Page) => page.getByRole("region").getByRole("heading", { level: 2 });

async function enterLevel1(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.locator('[data-floor="level-01"]').click();
}

test("the clip plays under the caption, then the room fades in", async ({ page }) => {
  await enterLevel1(page);
  await expect(page.getByText("Entering residence")).toBeVisible();
  await expect(page).toHaveURL("/floor/level-01/l1-living");
  await expect.poll(() => page.evaluate(() => document.querySelector("video")?.currentTime ?? 0)).toBeGreaterThan(0.5);
  await expect(tourHeading(page)).toHaveText("Living room");
  await expect(page.getByText("Entering residence")).toBeHidden();
});

test("Skip goes straight to the room", async ({ page }) => {
  // Hold the clip back so the overlay is certainly still up when Skip is pressed.
  await page.route("**/*.mp4", async (r) => {
    await new Promise((res) => setTimeout(res, 2000));
    await r.continue().catch(() => {});
  });
  await enterLevel1(page);
  const started = Date.now();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(tourHeading(page)).toHaveText("Living room");
  expect(Date.now() - started).toBeLessThan(3000);
});

test("a blocked clip falls back to the simple fade", async ({ page }) => {
  await page.route("**/*.mp4", (r) => r.abort());
  await enterLevel1(page);
  await expect(tourHeading(page)).toHaveText("Living room");
});

test("blocked autoplay falls back to the simple fade", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
  });
  await enterLevel1(page);
  await expect(tourHeading(page)).toHaveText("Living room");
});

test("a clip that is slow to start is abandoned after 2.5 s", async ({ page }) => {
  await page.route("**/*.mp4", async (r) => {
    await new Promise((res) => setTimeout(res, 15_000));
    await r.continue().catch(() => {});
  });
  await enterLevel1(page);
  await expect(tourHeading(page)).toHaveText("Living room", { timeout: 6000 });
});

test("reduced motion skips the clip entirely", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await enterLevel1(page);
  await expect(page.getByText("Entering residence")).toBeVisible();
  await expect(tourHeading(page)).toHaveText("Living room");
  expect(await page.locator("video").count()).toBe(0);
});

test("a floor without a clip uses the simple fade", async ({ page }) => {
  await page.goto("/");
  await page.locator('[data-floor="level-05"]').click();
  await expect(page.getByText("Entering residence")).toBeVisible();
  expect(await page.locator("video").count()).toBe(0);
  await expect(tourHeading(page)).toHaveText("Living room");
});

test("a blocked panorama leaves a usable tour", async ({ page }) => {
  await page.route("**/pano/living.jpg", (r) => r.abort());
  await page.goto("/floor/level-01/l1-living");
  await expect(page.getByText("This room couldn't be loaded")).toBeVisible();
  // The room list still works and a room that loads clears the error.
  await page.getByRole("navigation", { name: "Rooms" }).getByRole("button", { name: "Kitchen & dining" }).click();
  await expect(tourHeading(page)).toHaveText("Kitchen & dining");
  await expect(page.getByText("This room couldn't be loaded")).toBeHidden();
  await page.getByRole("button", { name: "Exit tour" }).click();
  await expect(page).toHaveURL("/");
});

test("without WebGL the tour becomes a still-image gallery", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-expect-error -- test shim: report no WebGL, keep 2D working
    HTMLCanvasElement.prototype.getContext = function (type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : original.call(this, type as "2d", ...(rest as []));
    };
  });
  await page.goto("/floor/level-01/l1-living");
  await expect(page.getByText("Still images")).toBeVisible();
  await expect(page.getByRole("img", { name: "Living room, Level 01" })).toBeVisible();
  await page.getByRole("navigation", { name: "Rooms" }).getByRole("button", { name: "Bedroom" }).click();
  await expect(page.getByRole("img", { name: "Bedroom, Level 01" })).toBeVisible();
  await expect(page).toHaveURL("/floor/level-01/l1-bedroom");
  expect(await page.locator(".psv-canvas").count()).toBe(0);
});

test("clicks during the transition are ignored", async ({ page }) => {
  await enterLevel1(page);
  await page.locator('[data-floor="level-03"]').click({ force: true }).catch(() => {}); // facade is inert now
  await expect(page).toHaveURL("/floor/level-01/l1-living");
  await expect(tourHeading(page)).toHaveText("Living room");
  await page.goBack();
  await expect(page).toHaveURL("/");
});
