import { test, expect } from "@playwright/test";
import { createLiveSession, injectLiveSession } from "./helpers/auth";

test.describe("P12: CertiFlow SaaS Golden Path", () => {
  test.setTimeout(90000);

  test("P12.4 Auth Guard: unauthenticated request to /app redirects to /login", async ({ page }) => {
    await page.goto("/app");
    await page.waitForURL(/\/login/);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
  });

  test("P12.2-P12.36 Authenticated SaaS Shell, Dashboard Widgets, and Route Matrix", async ({ page, request }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    const session = await createLiveSession(request, { createTemplate: true, createCertificate: true });
    await injectLiveSession(page, session);

    // 1. Visit SaaS Dashboard
    await page.goto("/app");
    await page.waitForLoadState("networkidle");

    await expect(page.getByText("CertiFlow").first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText("Welcome back").first()).toBeVisible({ timeout: 10000 });

    // 2. Test Command Palette
    const searchTrigger = page.locator('[data-testid="command-palette-trigger"]');
    await expect(searchTrigger).toBeVisible();
    await searchTrigger.click();

    const paletteInput = page.locator('[data-testid="command-palette-input"]');
    await expect(paletteInput).toBeVisible({ timeout: 5000 });
    await paletteInput.fill("Templates");
    await page.keyboard.press("Escape");
    await expect(paletteInput).not.toBeVisible();

    // 3. Test Notification Center
    const bellBtn = page.locator("#notification-bell");
    await expect(bellBtn).toBeVisible();
    await bellBtn.click({ force: true });
    await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
    await page.keyboard.press("Escape");

    // 4. Verify Dashboard Widgets
    await expect(page.getByText("Total Certificates").first()).toBeVisible();
    await expect(page.getByText("Verification Scans").first()).toBeVisible();
    await expect(page.getByText("Email Delivery Rate").first()).toBeVisible();
    await expect(page.getByText("Issuance & Delivery Trend").first()).toBeVisible();
    await expect(page.getByText("Active Issuance Jobs").first()).toBeVisible();
    await expect(page.getByText("Plan Quota & Usage").first()).toBeVisible();

    // 5-15. Navigate key portal routes
    for (const [route, headingText] of [
      ["/app/templates", "Templates"],
      ["/app/imports", "Import Center"],
      ["/app/issuance", "Issuance"],
      ["/app/certificates", "Certificate Vault"],
      ["/app/credentials", "Digital Credentials"],
      ["/app/email", "Email Center"],
      ["/app/analytics", "Analytics"],
      ["/app/team", "Team Management"],
      ["/app/developer", "Developer Portal"],
      ["/app/billing", "Billing"],
      ["/app/settings", "Settings"],
    ] as const) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      await expect(page.getByText(headingText).first()).toBeVisible({ timeout: 15000 });
    }

    // 16. Verify Public Verification Portal with live certificate code
    await page.goto(`/verify/${encodeURIComponent(session.certificate!.verification_code)}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Verified Authentic/i).first()).toBeVisible({ timeout: 15000 });
  });
});
