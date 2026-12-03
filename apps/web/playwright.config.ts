import { defineConfig, devices } from "@playwright/test";

// End-to-end and accessibility tests against the production build (vite preview).
// Locally, set CHROME=/path/to/chrome to use an installed browser instead of Playwright's download.
const chrome = process.env.CHROME ? { launchOptions: { executablePath: process.env.CHROME, args: ["--no-sandbox"] } } : {};

export default defineConfig({
  testDir: "e2e",
  timeout: 180_000,
  expect: { timeout: 60_000 },
  fullyParallel: false,
  workers: 2,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: "http://127.0.0.1:4173", trace: "retain-on-failure", ...chrome },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, ...chrome }, testIgnore: /phone\.spec\.ts/ },
    { name: "phone", use: { ...devices["Pixel 7"], ...chrome }, testMatch: /phone\.spec\.ts/ },
  ],
  webServer: { command: "pnpm exec vite preview --port 4173 --strictPort --host 127.0.0.1", url: "http://127.0.0.1:4173", reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
