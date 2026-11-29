import { test, expect } from "@playwright/test";
import * as path from "path";
import * as fs from "fs";
import { API_URL } from "./helpers/auth";

const SAMPLE_CSV = path.resolve(process.cwd(), "sample_recipients.csv");
const TMP_ARTIFACT_DIR = path.resolve(process.cwd(), "test-results", "master-journey");
if (!fs.existsSync(TMP_ARTIFACT_DIR)) {
  fs.mkdirSync(TMP_ARTIFACT_DIR, { recursive: true });
}

test.describe("E2E: CertiFlow Production Master Journey", () => {
  test.setTimeout(120000);

  test("executes full real stack: Landing -> Signup -> Create & Publish Template -> Import CSV -> Issue -> Vault -> Verify PDF & Tamper Detection -> Revoke -> API Key -> Settings -> Logout", async ({ page, request }, testInfo) => {
    const unique = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const email = `journey_${unique}@certiflow.io`;
    const initialName = "Journey Admin";
    const updatedName = `Updated Journey Admin ${unique}`;
    const templateName = `Prod Cohort ${unique}`;
    const recipientName = `Aria Production ${unique}`;
    const programName = "Distributed Trust Engineering";

    await page.setViewportSize(
      testInfo.project.name === "mobile"
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 }
    );

    // 1. Landing Page
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveTitle(/CertiFlow/i);
    await expect(page.getByRole("link", { name: /Create Certificates Free/i }).first()).toBeVisible();

    // 2. Real Signup -> Backend creates user + organization + JWT
    await page.goto("/signup");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: /Start creating free/i })).toBeVisible();
    await page.fill('input[placeholder="Atul Kumar"]', initialName);
    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', "MasterJourney2026!");
    await page.selectOption("select", "University / College");
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/app/, { timeout: 20000 });
    await expect(page.getByRole("heading", { name: new RegExp(`Welcome back, ${initialName}`, "i") })).toBeVisible({ timeout: 15000 });

    // Browser sessions are cookie-only. The test may read the HttpOnly cookie
    // from Playwright's privileged context only to exercise direct API setup.
    const cookies = await page.context().cookies(API_URL);
    const creds = {
      accessToken: cookies.find((cookie) => cookie.name === "certiflow_access_token")?.value || "",
      orgId: await page.evaluate(() => localStorage.getItem("certiflow_org_id") || ""),
    };
    expect(creds.accessToken).toBeTruthy();
    expect(creds.orgId).toBeTruthy();

    // 3. Templates -> Create Template via Modal -> Publish Template
    await page.goto("/app/templates");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /New Template/i }).first().click();
    await page.fill('input[placeholder*="ML Workshop"]', templateName);
    await page.getByRole("button", { name: /Create & Open Editor/i }).click();

    await expect(page).toHaveURL(/\/app\/(templates|projects)\/.*\/editor/, { timeout: 15000 });
    await expect(page.getByText(/A4 .*300 DPI/i)).toBeVisible();

    await page.goto("/app/templates");
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(templateName)).toBeVisible({ timeout: 10000 });
    await Promise.all([
      page.waitForResponse((resp) => resp.url().includes("/publish") && resp.status() === 200),
      page.getByRole("button", { name: /^Publish$/i }).first().click(),
    ]);
    await expect(page.getByRole("link", { name: /^Use$/i }).first()).toBeVisible({ timeout: 10000 });

    // Fetch created template version ID via backend API
    const tmplListResp = await request.get(`${API_URL}/api/v1/templates`, {
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        "X-Organization-Id": creds.orgId,
      },
    });
    expect(tmplListResp.ok()).toBeTruthy();
    const tmplListJson = await tmplListResp.json();
    const createdTemplate = tmplListJson.data.items.find((t: any) => t.name === templateName);
    expect(createdTemplate).toBeTruthy();

    // 4. Import Wizard -> Upload real sample_recipients.csv, map, validate, confirm
    await page.goto("/app/imports");
    await page.waitForLoadState("networkidle");
    const tmplSelect = page.locator("#template-select");
    await expect(tmplSelect.locator(`option[value="${createdTemplate.id}"]`)).toBeAttached({ timeout: 10000 });
    await tmplSelect.selectOption(createdTemplate.id);
    await page.locator("#recipient-file-input").setInputFiles(SAMPLE_CSV);
    await page.locator("#upload-analyze-btn").click();

    await expect(page.getByRole("heading", { name: /Map your columns/i })).toBeVisible({ timeout: 15000 });
    await page.locator("#validate-records-btn").click();
    await expect(page.getByRole("heading", { name: /Validation Results/i })).toBeVisible({ timeout: 15000 });
    await page.locator("#confirm-import-btn").click();
    await expect(page.getByRole("heading", { name: /Import Completed!/i })).toBeVisible({ timeout: 15000 });

    // 5. Generate Official Cryptographic Certificate via API + Inspect in Vault & Detail Page
    const genResp = await request.post(`${API_URL}/api/v1/certificates/generate`, {
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        "X-Organization-Id": creds.orgId,
      },
      data: {
        template_version_id: createdTemplate.current_version_id,
        data: {
          recipient_name: recipientName,
          email: `recipient_${unique}@example.com`,
          program_name: programName,
          issue_date: "2026-11-28",
        },
      },
    });
    expect(genResp.ok()).toBeTruthy();
    const issuedCert = (await genResp.json()).data;
    const verificationCode: string = issuedCert.verification_code;

    await page.goto("/app/certificates");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "Certificate Vault" })).toBeVisible();
    await expect(page.getByText(recipientName).first()).toBeVisible({ timeout: 15000 });

    await page.goto(`/app/certificates/${issuedCert.id}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: recipientName })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(issuedCert.certificate_number).first()).toBeVisible();

    // 6. Download Genuine PDF and Test Both Genuine + Tampered Upload on /verify
    const pdfResp = await request.get(`${API_URL}/api/v1/public/certificates/${encodeURIComponent(verificationCode)}/download`);
    expect(pdfResp.status()).toBe(200);
    const genuineBytes = await pdfResp.body();
    expect(genuineBytes.subarray(0, 4).toString()).toBe("%PDF");

    const validPdfPath = path.join(TMP_ARTIFACT_DIR, `valid_${unique}.pdf`);
    const tamperedPdfPath = path.join(TMP_ARTIFACT_DIR, `tampered_${unique}.pdf`);
    fs.writeFileSync(validPdfPath, genuineBytes);
    const tamperedBuf = Buffer.from(genuineBytes);
    tamperedBuf[tamperedBuf.length - 10] = (tamperedBuf[tamperedBuf.length - 10] + 1) % 256;
    fs.writeFileSync(tamperedPdfPath, tamperedBuf);

    await page.goto("/verify");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /PDF Checksum Check/i }).click();

    const pdfInput = page.locator('input[type="file"][accept="application/pdf"]');
    await pdfInput.setInputFiles(validPdfPath);
    await expect(page.getByText(/Cryptographic Hash Matched/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(recipientName).first()).toBeVisible();

    await pdfInput.setInputFiles(tamperedPdfPath);
    await expect(page.getByText(/PDF Verification Failed/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Cryptographic Hash Matched/i)).toHaveCount(0);

    fs.unlinkSync(validPdfPath);
    fs.unlinkSync(tamperedPdfPath);

    // 7. Public Verification Page (/verify/[code]) -> Revoke -> Confirm Revoked
    await page.goto(`/verify/${encodeURIComponent(verificationCode)}`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Verified Authentic/i).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(recipientName).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Download Verified PDF/i })).toBeEnabled();

    const revokeResp = await request.post(`${API_URL}/api/v1/certificates/${issuedCert.id}/revoke`, {
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        "X-Organization-Id": creds.orgId,
      },
      data: { reason: "Master E2E revocation check" },
    });
    expect(revokeResp.ok()).toBeTruthy();

    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/Revoked/i).first()).toBeVisible({ timeout: 15000 });

    // 8. Developer Portal -> Create Real API Key
    await page.goto("/app/developer");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "New API Key", exact: true }).click();
    await page.fill('input[placeholder*="Production API Key"]', `E2E Key ${unique}`);
    await page.getByRole("button", { name: /Create Key/i }).click();
    await expect(page.getByRole("heading", { name: /API Key Created/i })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /^Done$/i }).click();

    // 9. Settings -> Update Profile Name -> Verify Persistence
    await page.goto("/app/settings");
    await page.waitForLoadState("networkidle");
    const nameInput = page.locator("label", { hasText: /^Full Name$/ }).locator("..").locator("input");
    await nameInput.fill(updatedName);
    await page.getByRole("button", { name: /Save Profile/i }).click();
    await expect(page.getByText(/Settings saved successfully/i)).toBeVisible({ timeout: 15000 });

    await page.goto("/app");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: new RegExp(`Welcome back, ${updatedName}`, "i") })).toBeVisible({ timeout: 15000 });

    // 10. Logout -> Redirect to /login & Protected Routes Blocked
    if (testInfo.project.name === "mobile") {
      await page.getByRole("button", { name: /Open navigation menu/i }).click();
    }
    await page.locator("button:visible").filter({ hasText: email }).first().click();
    await page.locator("button:visible").filter({ hasText: /^Sign Out$/i }).first().click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
    await page.goto("/app");
    await expect(page).toHaveURL(/\/login/, { timeout: 15000 });
  });
});
