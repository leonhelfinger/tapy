import { test, expect } from "@playwright/test";

test.describe("Drag-and-Drop File Import (E2E)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
  });

  test("imports a .tapy file via drag-and-drop, creates a new sheet and updates content", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Drag and drop file import is primarily a desktop feature");

    const dropPayload = {
      fileName: "annual_financial_plan.tapy",
      content: "salary = 6000 USD\nrent = 1500 USD\nbonus = 500 USD",
      mimeType: "text/plain",
    };

    // Simulate dragover and drop on the editor workspace
    await page.evaluate(({ fileName, content, mimeType }) => {
      const file = new File([content], fileName, { type: mimeType });
      const dt = new DataTransfer();
      dt.items.add(file);

      const editorArea =
        document.querySelector('textarea[data-matrix-layer="textarea"]') ||
        document.querySelector(".relative.h-full.w-full");

      if (editorArea) {
        editorArea.dispatchEvent(
          new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt })
        );
        editorArea.dispatchEvent(
          new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })
        );
      }
    }, dropPayload);

    // Wait for the file to be processed and sheet created
    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await expect(textarea).toHaveValue(dropPayload.content, { timeout: 5000 });

    // Verify the results column renders calculated lines
    const results = page.locator('div[data-matrix-layer="results"]');
    await expect(results).toContainText(/6[.,]000/, { timeout: 5000 });

    // Verify tab title was updated to the file name without extension
    const activeTab = page.locator('[role="tab"][aria-selected="true"]');
    await expect(activeTab).toContainText("annual_financial_plan");
  });

  test("imports a .txt text file via drag-and-drop", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Drag and drop file import is primarily a desktop feature");

    const dropPayload = {
      fileName: "project_expenses.txt",
      content: "hosting = 45 EUR\ndomain = 15 EUR",
      mimeType: "text/plain",
    };

    await page.evaluate(({ fileName, content, mimeType }) => {
      const file = new File([content], fileName, { type: mimeType });
      const dt = new DataTransfer();
      dt.items.add(file);

      const editorArea =
        document.querySelector('textarea[data-matrix-layer="textarea"]') ||
        document.querySelector(".relative.h-full.w-full");

      if (editorArea) {
        editorArea.dispatchEvent(
          new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt })
        );
        editorArea.dispatchEvent(
          new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })
        );
      }
    }, dropPayload);

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await expect(textarea).toHaveValue(dropPayload.content, { timeout: 5000 });

    const activeTab = page.locator('[role="tab"][aria-selected="true"]');
    await expect(activeTab).toContainText("project_expenses");
  });
});
