import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Headless Chromium defaults to SwiftShader (software GPU), which mis-composites SVG images over the
// WebGL canvas. Real Chrome uses the GPU; do the same locally so tests see what users see.
const gpu = process.platform === "win32" ? { launchOptions: { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] } } : {};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  expect: { timeout: 10_000 }, // entry clips run 4.5 s before the tour fades in
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...gpu } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
    { name: "android", use: { ...devices["Pixel 7"], ...gpu } },
    { name: "iphone", use: { ...devices["iPhone 14"] } },
  ],
  // Tests run against the production build: `pnpm build` first.
  webServer: { command: `pnpm start --port ${PORT}`, port: PORT, reuseExistingServer: !process.env.CI },
});
