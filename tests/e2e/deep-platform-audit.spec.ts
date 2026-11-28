import { test, expect } from "@playwright/test";
import { API_URL, createLiveSession, injectLiveSession } from "./helpers/auth";

test.describe("Deep Platform Comprehensive Audit", () => {
  test.setTimeout(120000);

  const uncaughtPageErrors: { url: string; error: string }[] = [];

  test.beforeEach(async ({ page }) => {
    page.on("pageerror", (err) => {
      uncaughtPageErrors.push({ url: page.url(), error: err.message });
    });

    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("1. Comprehensive Audit: All Public Marketing Pages & Legal Pages", async ({ page }) => {
    const publicRoutes = [
      { path: "/", titleMatcher: /CertiFlow/i },
      { path: "/about", titleMatcher: /About|CertiFlow/i },
      { path: "/contact", titleMatcher: /Contact|CertiFlow/i },
      { path: "/pricing", titleMatcher: /Pricing|CertiFlow/i },
      { path: "/privacy", titleMatcher: /Privacy|CertiFlow/i },
      { path: "/terms", titleMatcher: /Terms|CertiFlow/i },
      { path: "/security", titleMatcher: /Security|CertiFlow/i },
      { path: "/resources", titleMatcher: /Resources|CertiFlow/i },
      { path: "/templates", titleMatcher: /Templates|CertiFlow/i },
    ];

    for (const route of publicRoutes) {
      await page.goto(route.path);
      await page.waitForLoadState("domcontentloaded");
      await expect(page).toHaveTitle(route.titleMatcher);
      const heading = page.getByRole("heading", { level: 1 }).first();
      await expect(heading).toBeVisible();
    }
  });

  test("2. Comprehensive Audit: Interactive Marketing Features", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const pricingSection = page.locator("#pricing");
    if (await pricingSection.isVisible()) {
      await pricingSection.scrollIntoViewIfNeeded();
      const annualToggle = page.getByRole("button", { name: /Yearly|Annual/i }).first();
      if (await annualToggle.isVisible()) {
        await annualToggle.click();
        await page.waitForTimeout(200);
      }
    }

    const demo = page.locator("#demo");
    if (await demo.isVisible()) {
      await demo.scrollIntoViewIfNeeded();
      const recipientButtons = page.locator("#demo button");
      if ((await recipientButtons.count()) > 0) {
        await recipientButtons.first().click();
        await page.waitForTimeout(150);
      }
    }
  });

  test("3. Comprehensive Audit: All Authenticated SaaS Dashboard Routes (Real Session)", async ({ page, request }) => {
    const session = await createLiveSession(request, { createTemplate: true, createCertificate: true });
    await injectLiveSession(page, session);

    const saasRoutes = [
      { path: "/app", expectedText: "Welcome back" },
      { path: "/app/projects", expectedText: "Projects" },
      { path: "/app/templates", expectedText: "Templates" },
      { path: "/app/imports", expectedText: "Import" },
      { path: "/app/issuance", expectedText: "Issuance" },
      { path: "/app/certificates", expectedText: "Certificate Vault" },
      { path: "/app/credentials", expectedText: "Digital Credentials" },
      { path: "/app/email", expectedText: "Email" },
      { path: "/app/analytics", expectedText: "Analytics" },
      { path: "/app/reports", expectedText: "Reports" },
      { path: "/app/team", expectedText: "Team" },
      { path: "/app/developer", expectedText: "Developer" },
      { path: "/app/billing", expectedText: "Billing" },
      { path: "/app/settings", expectedText: "Settings" },
    ];

    for (const route of saasRoutes) {
      await page.goto(route.path);
      await page.waitForLoadState("domcontentloaded");
      await expect(page.getByText(new RegExp(route.expectedText, "i")).first()).toBeVisible({ timeout: 15000 });
    }
  });

  test("4. Comprehensive Audit: Live Certificate Verification, Download, Revocation & Invalid Rejection", async ({ page, request }) => {
    const session = await createLiveSession(request, {
      createTemplate: true,
      createCertificate: true,
      recipientName: "Priya Verification E2E",
      programName: "Applied Cryptography Cohort",
    });
    const cert = session.certificate!;

    // 1. Valid live certificate
    await page.goto(`/verify/${encodeURIComponent(cert.verification_code)}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Verified Authentic/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Priya Verification E2E").first()).toBeVisible();

    const dlBtn = page.getByRole("button", { name: /Download Verified PDF/i });
    await expect(dlBtn).toBeEnabled();

    // Verify public download endpoint serves genuine PDF bytes
    const pdfResp = await request.get(`${API_URL}/api/v1/public/certificates/${encodeURIComponent(cert.verification_code)}/download`);
    expect(pdfResp.status()).toBe(200);
    const pdfBuf = await pdfResp.body();
    expect(pdfBuf.subarray(0, 4).toString()).toBe("%PDF");

    // 2. Revoke certificate & verify revoked status reflected
    const revResp = await request.post(`${API_URL}/api/v1/certificates/${cert.id}/revoke`, {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "X-Organization-Id": session.orgId,
      },
      data: { reason: "Audit revocation test" },
    });
    expect(revResp.ok()).toBeTruthy();

    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Revoked/i).first()).toBeVisible({ timeout: 15000 });

    // 3. Non-existent ID must fail closed
    await page.goto("/verify/CERT-TOTALLY-INVALID-9999");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Certificate Not Found|Verification Failed|Unable to Verify/i).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Verified Authentic/i)).toHaveCount(0);
  });

  test("5. Comprehensive Audit: Verify Zero Uncaught JavaScript Runtime Errors", async () => {
    expect(uncaughtPageErrors).toEqual([]);
  });
});
