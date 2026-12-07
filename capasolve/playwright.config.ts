import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests.
 *
 *  - Local:   npm run test:e2e                (starts `vite dev` on :5173)
 *  - Preview: E2E_BASE_URL=https://<preview>.vercel.app npm run test:e2e
 *
 * Authenticated specs run only when E2E_EMAIL / E2E_PASSWORD are set (use a dedicated test
 * account in a staging workspace — never a real customer account).
 */
const baseURL = process.env.E2E_BASE_URL || "http://localhost:5173";
const useLocalServer = !process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    // Vercel Deployment Protection bypass for automated preview testing (optional).
    extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
      ? { "x-vercel-protection-bypass": process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
      : undefined,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: useLocalServer
    ? {
        command: "npm run dev -- --port 5173 --strictPort",
        url: baseURL,
        reuseExistingServer: true,
        timeout: 120_000,
      }
    : undefined,
});
