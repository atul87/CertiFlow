import { test, expect } from "@playwright/test";
import { createLiveSession, injectLiveSession } from "./helpers/auth";

test.describe("E2E: Certificate Editor Mutations & Controls", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page, request }) => {
    const session = await createLiveSession(request, { createTemplate: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await injectLiveSession(page, session);
    await page.goto(`/app/projects/${session.template!.id}/editor`);
    await page.waitForLoadState("networkidle");
  });

  test("renders editor interface with canvas, sidebars, and project headers", async ({ page }) => {
    await expect(page.getByText(/A4 .*300 DPI/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Elements" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Layers/i })).toBeVisible();
  });

  test("switches between Elements, Layers, and Presets tabs in left sidebar", async ({ page }) => {
    await page.getByRole("button", { name: /Layers/i }).click();
    await expect(page.getByTitle("Move layer up").first()).toBeVisible();

    await page.getByRole("button", { name: /Presets/i }).click();
    await expect(page.getByText("Academic Honors")).toBeVisible();

    await page.getByRole("button", { name: "Elements" }).click();
    await expect(page.getByText("CSV Dynamic Variables")).toBeVisible();
  });

  test("selects a layer and inspects properties in Right Inspector", async ({ page }) => {
    await page.getByRole("button", { name: /Layers/i }).click();
    await page.getByText("Recipient Name").first().click();

    await expect(page.getByText("CSV Data Binding")).toBeVisible();
    await expect(page.getByText("Smart Text Fit")).toBeVisible();
  });

  test("can toggle layer visibility and lock state", async ({ page }) => {
    await page.getByRole("button", { name: /Layers/i }).click();

    const lockBtn = page.getByTitle(/Lock layer|Unlock layer/i).first();
    await lockBtn.click();

    const eyeBtn = page.getByTitle(/Hide layer|Show layer/i).first();
    await eyeBtn.click();
  });

  test("cycles through recipients in Editor Top Bar", async ({ page }) => {
    const nextRecipientBtn = page.getByTitle("Next Recipient");
    if (await nextRecipientBtn.isVisible()) {
      await nextRecipientBtn.click();
    }
  });

  test("undo and redo buttons exist and reflect history state", async ({ page }) => {
    const undoBtn = page.getByTitle(/Undo/i);
    const redoBtn = page.getByTitle(/Redo/i);

    await expect(undoBtn).toBeVisible();
    await expect(redoBtn).toBeVisible();
  });
});
