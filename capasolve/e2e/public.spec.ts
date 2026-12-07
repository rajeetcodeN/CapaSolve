import { test, expect } from "@playwright/test";

/** Smoke tests that need no account. Safe to run against any environment. */

test.describe("public site", () => {
  for (const path of [
    "/",
    "/pricing",
    "/login",
    "/signup",
    "/forgot-password",
    "/privacy",
    "/terms",
  ]) {
    test(`${path} renders without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(path);
      expect(res?.status(), `HTTP status for ${path}`).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
      expect(errors, `uncaught page errors on ${path}`).toEqual([]);
    });
  }

  test("protected pages redirect anonymous users to /login", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login rejects a wrong password", async ({ page }) => {
    await page.goto("/login");
    await page.locator("#email").fill(`nobody+${Date.now()}@example.invalid`);
    await page.locator("#password").fill("definitely-wrong-password");
    await page.getByRole("button", { name: /sign in|anmelden/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("security baseline", () => {
  test("HTML responses carry security headers", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("health endpoint reports ok", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ status: "ok", db: "ok" });
  });

  test("REST API rejects requests without a valid key", async ({ request }) => {
    expect((await request.get("/api/v1/orders")).status()).toBe(401);
    const legacy = await request.get("/api/v1/orders", {
      headers: { "X-API-Key": "demo-api-key" },
    });
    expect(legacy.status()).toBe(401);
  });

  test("auth proxy refuses cross-site origins", async ({ request }) => {
    const res = await request.post("/api/auth/sign-in/email", {
      headers: { Origin: "https://evil.example" },
      data: { email: "a@b.c", password: "x" },
    });
    expect(res.status()).toBe(403);
  });
});
