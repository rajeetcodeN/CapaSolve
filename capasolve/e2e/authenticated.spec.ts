import { test, expect, type Page } from "@playwright/test";

/**
 * Signed-in flows. Requires a dedicated TEST account in a staging workspace:
 *   E2E_EMAIL, E2E_PASSWORD
 * Skipped automatically when the variables are absent.
 */
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;

test.skip(!email || !password, "E2E_EMAIL / E2E_PASSWORD not set");

async function signIn(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill(email!);
  await page.locator("#password").fill(password!);
  await page.getByRole("button", { name: /sign in|anmelden/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
}

test("sign in lands on the dashboard with a workspace", async ({ page }) => {
  await signIn(page);
  await expect(page.locator("body")).not.toContainText("No active organization");
});

test("settings shows team management", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings");
  await expect(page.getByText(/Team Members|Team & Mitglieder/i).first()).toBeVisible();
});
