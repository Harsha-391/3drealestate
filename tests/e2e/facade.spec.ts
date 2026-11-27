import { expect, test, type Page } from "@playwright/test";
import sample from "../../content/project";

const hero = sample.project.heroImage;
const floor1 = sample.floors[0];

// Where a hero-pixel point should land on screen under object-fit: cover, centred.
async function expectedPoint(page: Page, [x, y]: [number, number]) {
  const { width: vw, height: vh } = page.viewportSize()!;
  const s = Math.max(vw / hero.width, vh / hero.height);
  return { x: (vw - hero.width * s) / 2 + x * s, y: (vh - hero.height * s) / 2 + y * s };
}

test("facade shows project text from the server", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: sample.project.name })).toBeVisible();
  await expect(page.getByText(sample.project.city)).toBeVisible();
});

for (const width of [360, 768, 1440, 2560]) {
  test(`polygons follow the cover-cropped image at ${width}px`, async ({ page, browserName }, info) => {
    test.skip(info.project.name !== "chromium", "geometry is engine-independent; one run is enough");
    await page.setViewportSize({ width, height: width < 768 ? 780 : width < 1440 ? 1024 : Math.round(width * 0.5625) + 40 });
    await page.goto("/");
    for (const f of sample.floors) {
      // Where the browser actually maps each polygon point (boundingBox would include stroke miters).
      const actual = await page.locator(`[data-floor="${f.id}"]`).evaluate((el: SVGPolygonElement) => {
        const m = el.getScreenCTM()!;
        return Array.from(el.points, (p) => ({ x: p.x * m.a + m.e, y: p.y * m.d + m.f }));
      });
      for (const [i, point] of f.polygon.entries()) {
        const want = await expectedPoint(page, point);
        expect(Math.abs(actual[i].x - want.x)).toBeLessThan(0.5);
        expect(Math.abs(actual[i].y - want.y)).toBeLessThan(0.5);
      }
    }
    void browserName;
  });
}

test("keyboard: focusing a floor opens its panel, Escape closes it", async ({ page }, info) => {
  test.skip(info.project.name === "iphone" || info.project.name === "android", "keyboard flow is desktop");
  await page.goto("/");
  const button = page.getByRole("button", { name: new RegExp(`^Level 01, ${floor1.name}`) });
  await button.focus();
  const panel = page.getByRole("complementary", { name: floor1.name });
  await expect(panel).toBeVisible();
  await expect(panel.getByText(floor1.carpetArea)).toBeVisible();
  await button.press("Enter");
  await expect(panel.getByRole("button", { name: "Explore this floor" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
});

test("hover opens the panel and it stays open on the way to the panel", async ({ page }, info) => {
  test.skip(info.project.name === "iphone" || info.project.name === "android", "hover is desktop");
  await page.goto("/");
  const panel = page.getByRole("complementary", { name: floor1.name });
  // Retry the hover until hydration has attached the handlers.
  await expect(async () => {
    await page.mouse.move(0, 0);
    await page.locator(`[data-floor="${floor1.id}"]`).hover();
    await expect(panel).toBeVisible({ timeout: 300 });
  }).toPass();
  const box = (await page.locator(`[data-floor="${floor1.id}"]`).boundingBox())!;
  await page.mouse.move(1300, box.y + box.height / 2, { steps: 8 }); // off the floor, into the panel
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button", { name: "Explore this floor" })).toBeVisible();
  await panel.getByRole("button", { name: "Close floor details" }).click();
  await expect(panel).toBeHidden();
});

test("touch: first tap selects, the button enters, exit returns", async ({ page }, info) => {
  test.skip(info.project.name !== "iphone" && info.project.name !== "android", "touch flow");
  await page.goto("/");
  await page.getByRole("button", { name: /^Level 02,/ }).tap();
  const panel = page.getByRole("complementary", { name: sample.floors[1].name });
  await expect(panel).toBeVisible();
  await expect(page).toHaveURL("/");
  await panel.getByRole("button", { name: "Explore this floor" }).tap();
  await expect(page).toHaveURL(`/floor/${sample.floors[1].id}/${sample.floors[1].startRoomId}`);
  await page.getByRole("button", { name: "Exit tour" }).tap();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("click a floor enters; browser back returns to the facade", async ({ page }, info) => {
  test.skip(info.project.name === "iphone" || info.project.name === "android", "mouse flow");
  await page.goto("/");
  await page.locator(`[data-floor="${floor1.id}"]`).click();
  await expect(page).toHaveURL(`/floor/${floor1.id}/${floor1.startRoomId}`);
  await expect(page.getByRole("region", { name: /Living room, Level 01/ })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("region", { name: /Living room/ })).toBeHidden();
  await page.goForward();
  await expect(page.getByRole("region", { name: /Living room, Level 01/ })).toBeVisible();
});

test("a deep link opens the room directly and unknown ids 404", async ({ page }) => {
  await page.goto("/floor/level-02/l2-kitchen");
  await expect(page.getByRole("region", { name: /Kitchen & dining, Level 02/ })).toBeVisible();
  const res = await page.goto("/floor/level-02/l1-kitchen");
  expect(res?.status()).toBe(404);
});
