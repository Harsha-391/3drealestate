import { expect, test, type Page } from "@playwright/test";

const mobile = (name: string) => name === "iphone" || name === "android";

async function openRoom(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator(".psv-canvas")).toBeVisible();
  await expect(page.getByRole("status")).toBeHidden({ timeout: 15_000 }); // "Loading room…" gone = panorama ready
}

const heading = (page: Page) => page.getByRole("region").getByRole("heading", { level: 2 });

test("a hotspot moves to the next room and back returns, then exits", async ({ page }, info) => {
  await openRoom(page, "/floor/level-01/l1-living");
  const balcony = page.locator(".hotspot", { hasText: "Balcony" });
  if (mobile(info.project.name)) await balcony.tap();
  else await balcony.click();
  await expect(page).toHaveURL("/floor/level-01/l1-balcony");
  await expect(heading(page)).toHaveText("Balcony");
  await expect(page.locator(".hotspot", { hasText: "Living room" })).toBeVisible(); // markers follow the room

  await page.getByRole("button", { name: "Back to Living room" }).click();
  await expect(page).toHaveURL("/floor/level-01/l1-living");
  await expect(heading(page)).toHaveText("Living room");

  await page.getByRole("button", { name: "Back to the building" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.locator(".psv-canvas")).toHaveCount(0);
});

test("keyboard: the room list reaches every room", async ({ page }, info) => {
  test.skip(mobile(info.project.name), "keyboard flow is desktop");
  await openRoom(page, "/floor/level-01/l1-living");
  const rooms = page.getByRole("navigation", { name: "Rooms" });
  await expect(rooms.getByRole("button", { name: "Living room" })).toHaveAttribute("aria-current", "location");
  await rooms.getByRole("button", { name: "Bedroom" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/floor/level-01/l1-bedroom");
  await expect(rooms.getByRole("button", { name: "Bedroom" })).toHaveAttribute("aria-current", "location");
});

test("browser back and forward move between rooms", async ({ page }, info) => {
  test.skip(mobile(info.project.name), "same logic on every device; desktop is enough");
  await openRoom(page, "/floor/level-02/l2-living");
  await page.getByRole("navigation", { name: "Rooms" }).getByRole("button", { name: "Kitchen & dining" }).click();
  await expect(page).toHaveURL("/floor/level-02/l2-kitchen");
  await page.goBack();
  await expect(page).toHaveURL("/floor/level-02/l2-living");
  await expect(heading(page)).toHaveText("Living room");
  await page.goForward();
  await expect(heading(page)).toHaveText("Kitchen & dining");
});

test("entering and exiting 10 times leaves no viewer behind and logs no errors", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "lifecycle check; one engine is enough");
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => (m.type() === "error" || /WebGL contexts/.test(m.text())) && errors.push(m.text()));

  await page.goto("/");
  for (let i = 0; i < 10; i++) {
    const floor = `level-0${(i % 5) + 1}`;
    await page.locator(`[data-floor="${floor}"]`).click();
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.getByRole("region").getByRole("status")).toBeHidden({ timeout: 15_000 });
    await expect(page.locator(".psv-canvas")).toHaveCount(1);
    await page.getByRole("button", { name: "Exit tour" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator(".psv-container")).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
