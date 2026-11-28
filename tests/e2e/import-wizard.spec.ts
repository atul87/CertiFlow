import { test, expect } from "@playwright/test";
import * as path from "path";
import * as fs from "fs";
import { createLiveSession, injectLiveSession } from "./helpers/auth";

const ARTIFACT_DIR = path.resolve(process.cwd(), "test-results", "artifacts");
if (!fs.existsSync(ARTIFACT_DIR)) {
  fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
}
const SAMPLE_CSV = path.resolve(process.cwd(), "sample_recipients.csv");

test.describe("E2E: Import Wizard End-to-End Flow", () => {
  test.setTimeout(90000);

  test("completes the 4-step import lifecycle: Upload -> Mapping -> Validation -> Confirm -> Reset", async ({ page, request }) => {
    const session = await createLiveSession(request, { createTemplate: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await injectLiveSession(page, session);

    // 1. Navigate to Imports Center
    await page.goto("/app/imports");
    await page.waitForLoadState("networkidle");

    // Verify page header and wizard container
    await expect(page.getByRole("heading", { name: /Import Center/i })).toBeVisible();
    await expect(page.getByText("Upload your recipient list")).toBeVisible();

    const uploadBtn = page.locator("#upload-analyze-btn");
    await expect(uploadBtn).toBeDisabled();

    // 2. Select real published template & attach sample_recipients.csv
    const templateSelect = page.locator("#template-select");
    await expect(templateSelect).toBeVisible();
    if (session.template) {
      await expect(templateSelect.locator(`option[value="${session.template.id}"]`)).toBeAttached({ timeout: 10000 });
      await templateSelect.selectOption(session.template.id);
    }

    const fileInput = page.locator("#recipient-file-input");
    await fileInput.setInputFiles(SAMPLE_CSV);
    await expect(page.getByText("sample_recipients.csv")).toBeVisible();
    await expect(uploadBtn).toBeEnabled();

    await page.screenshot({ path: `${ARTIFACT_DIR}/step0_file_selected.png` });

    // 3. Upload & Analyze -> Step 1 (Mapping)
    await uploadBtn.click();
    await expect(page.getByRole("heading", { name: /Map your columns/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/We detected/i)).toBeVisible();
    await expect(page.getByText("CSV Column")).toBeVisible();
    await expect(page.getByText("CertiFlow Field")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/step1_mapping.png` });

    // 4. Validate Records -> Step 2 (Validation) against FastAPI backend
    const validateBtn = page.locator("#validate-records-btn");
    await expect(validateBtn).toBeEnabled();
    await validateBtn.click();

    await expect(page.getByRole("heading", { name: /Validation Results/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Total Rows")).toBeVisible();
    await expect(page.locator("p", { hasText: /^Valid$/ })).toBeVisible();
    await expect(page.locator("p", { hasText: /^Errors$/ })).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/step2_validation.png` });

    // Navigate back & forward
    await page.locator("#validation-back-btn").click();
    await expect(page.getByRole("heading", { name: /Map your columns/i })).toBeVisible();
    await page.locator("#validate-records-btn").click();
    await expect(page.getByRole("heading", { name: /Validation Results/i })).toBeVisible({ timeout: 15000 });

    // 5. Confirm Import -> Step 3
    const confirmBtn = page.locator("#confirm-import-btn");
    await expect(confirmBtn).toBeEnabled();
    await confirmBtn.click();

    await expect(page.getByRole("heading", { name: /Import Completed!/i })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Successfully imported/i)).toBeVisible();
    await expect(page.locator("#launch-issuance-btn")).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/step3_confirm.png` });

    // 6. Reset Flow
    await page.locator("#import-another-btn").click();
    await expect(page.getByText("Upload your recipient list")).toBeVisible();
    await expect(page.locator("#upload-analyze-btn")).toBeDisabled();
  });

  test("verifies unauthenticated user gets redirected to login without demo bypass", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    await page.goto("/app/imports");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/.*\/login\?redirect=%2Fapp%2Fimports/);
    await expect(page.getByRole("heading", { name: /Welcome back/i })).toBeVisible();
    await expect(page.getByText(/Offline \/ Demo Mode/i)).toHaveCount(0);

    await context.close();
  });
});
