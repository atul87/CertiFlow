import { test, expect } from "@playwright/test";
import path from "path";
import fs from "fs";
import { createLiveSession, injectLiveSession } from "./helpers/auth";

test.describe("Browser Connectivity & Platform Validation", () => {
  test.setTimeout(90000);

  const ARTIFACT_DIR = process.env.ARTIFACT_DIR || path.resolve(process.cwd(), "test-results", "artifacts");
  if (!fs.existsSync(ARTIFACT_DIR)) {
    fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
  }

  test("validates landing page, interactive demo, pricing, live dashboard, templates, certificates and verification", async ({ page, request }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Step 1: Landing Page
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveTitle(/CertiFlow/i);
    await expect(page.getByRole("heading", { name: /Create hundreds of personalized certificates/i })).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_01_landing_hero.png") });

    // Step 2: Interactive Demo Section
    const demoSection = page.locator("#demo");
    await expect(demoSection).toBeVisible();
    await demoSection.scrollIntoViewIfNeeded();
    await expect(page.getByRole("heading", { name: "Upload CSV" })).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_02_interactive_demo.png") });

    // Step 3: Pricing Matrix
    const pricingSection = page.locator("#pricing");
    await pricingSection.scrollIntoViewIfNeeded();
    await expect(page.getByText("₹1,999")).toBeVisible();
    await expect(page.getByText("Comprehensive Feature Matrix")).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_03_pricing_matrix.png") });

    // Step 4: Live Authenticated SaaS Dashboard
    const session = await createLiveSession(request, {
      createTemplate: true,
      createCertificate: true,
      recipientName: "Live Browser Audit Recipient",
      programName: "AI Systems Verification",
    });
    await injectLiveSession(page, session);

    await page.goto("/app");
    await page.waitForLoadState("networkidle");

    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Total Certificates/i)).toBeVisible();
    await expect(page.getByText(/Issuance & Delivery Trend/i)).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_04_dashboard_overview.png") });

    // Step 5: Projects / Templates Studio
    await page.goto("/app/projects");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(session.template!.name).first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_05_projects_templates.png") });

    // Step 6: Certificate Vault
    await page.goto("/app/certificates");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Certificate Vault" })).toBeVisible();
    await expect(page.getByText("Live Browser Audit Recipient").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_06_certificate_vault.png") });

    // Step 7: Public Credential Verification Portal
    await page.goto(`/verify/${encodeURIComponent(session.certificate!.verification_code)}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Verified Authentic/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("heading", { name: "Official Credential Verification" })).toBeVisible();
    await expect(page.getByText("Live Browser Audit Recipient").first()).toBeVisible();
    await expect(page.getByText(/SHA-256 Signature/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Download Verified PDF/i })).toBeEnabled();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, "live_07_public_verification.png") });
  });
});
