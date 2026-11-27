// pnpm screenshots <folder>  — review shots against a running production server (pnpm start --port 3100).
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, devices, webkit, type Page } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const out = path.join("screenshots", process.argv[2] ?? "latest");
mkdirSync(out, { recursive: true });

type Shot = {
  name: string;
  width: number;
  height: number;
  url?: string;
  setup?: (p: Page) => Promise<unknown>; // before navigation (routes, init scripts)
  act?: (p: Page) => Promise<unknown>;
};

const enter = (floor: string, wait: number) => async (p: Page) => {
  await p.locator(`[data-floor="${floor}"]`).click();
  await p.waitForTimeout(wait);
};

const desktop: Shot[] = [
  { name: "2560-floor-02", width: 2560, height: 1440, act: (p) => p.locator('[data-floor="level-02"]').hover() },
  { name: "1440-idle", width: 1440, height: 900 },
  { name: "1440-floor-01", width: 1440, height: 900, act: (p) => p.locator('[data-floor="level-01"]').hover() },
  { name: "1440-keyboard-floor-03", width: 1440, height: 900, act: (p) => p.getByRole("button", { name: /^Level 03,/ }).focus() },
  { name: "768-floor-03", width: 768, height: 1024, act: (p) => p.getByRole("button", { name: /^Level 03,/ }).click() },
  { name: "360-idle", width: 360, height: 780 },
  { name: "1440-tour-living", width: 1440, height: 900, url: "/floor/level-01/l1-living" },
  {
    name: "1440-tour-mid-transition",
    width: 1440,
    height: 900,
    url: "/floor/level-01/l1-living",
    act: async (p) => {
      await p.locator(".hotspot", { hasText: "Balcony" }).click();
      await p.waitForTimeout(250); // mid zoom toward the door
    },
  },
  { name: "1440-tour-kitchen", width: 1440, height: 900, url: "/floor/level-03/l3-kitchen" },
  { name: "768-tour-terrace", width: 768, height: 1024, url: "/floor/level-05/l5-terrace" },
  { name: "1440-mid-entering-clip", width: 1440, height: 900, act: enter("level-01", 1600) },
  { name: "1440-mid-entering-crossfade", width: 1440, height: 900, act: enter("level-01", 3300) },
  { name: "1440-mid-entering-no-clip", width: 1440, height: 900, act: enter("level-05", 350) },
  {
    name: "1440-tour-pano-blocked",
    width: 1440,
    height: 900,
    url: "/floor/level-01/l1-living",
    setup: (p) => p.route("**/pano/living.jpg", (r) => r.abort()),
  },
  {
    name: "1440-tour-no-webgl",
    width: 1440,
    height: 900,
    url: "/floor/level-01/l1-living",
    setup: (p) =>
      p.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        // @ts-expect-error -- shim: report no WebGL
        HTMLCanvasElement.prototype.getContext = function (t: string, ...r: unknown[]) {
          return /webgl/.test(t) ? null : original.call(this, t as "2d", ...(r as []));
        };
      }),
  },
];

async function main() {
  // Hardware GPU, like real Chrome (headless SwiftShader mis-composites SVG over WebGL).
  const browser = await chromium.launch(
    process.platform === "win32" ? { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] } : {},
  );
  for (const s of desktop) {
    const page = await browser.newPage({ viewport: { width: s.width, height: s.height } });
    await s.setup?.(page);
    await page.goto(BASE + (s.url ?? "/"));
    await page.waitForLoadState("load");
    await page.waitForTimeout(s.url ? 2500 : 800); // hydration (+ panorama for tour shots)
    await s.act?.(page);
    if (!s.name.includes("mid-")) await page.waitForTimeout(500); // let 300ms transitions settle
    await page.screenshot({ path: path.join(out, `${s.name}.png`) });
    await page.close();
  }
  await browser.close();

  // Real touch emulation for the bottom sheet.
  const wk = await webkit.launch();
  const page = await wk.newPage({ ...devices["iPhone 14"] });
  await page.goto(BASE);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(out, "iphone-idle.png") });
  await page.getByRole("button", { name: /^Level 02,/ }).tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, "iphone-sheet-floor-02.png") });
  await page.goto(BASE + "/floor/level-01/l1-living");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: path.join(out, "iphone-tour-living.png") });
  await page.getByRole("button", { name: "Rooms" }).tap();
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, "iphone-tour-rooms-open.png") });
  await wk.close();
  console.log(`saved to ${out}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
