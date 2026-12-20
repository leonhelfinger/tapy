import { test, expect } from "@playwright/test";
import { openEditor } from "./seed-workspace";

test.describe("Drag-and-Drop File Import (E2E)", () => {
  test.beforeEach(async ({ page }) => {
    await openEditor(page);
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

  test("rejects a binary file with a toast and leaves the workspace unchanged", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Drag and drop file import is primarily a desktop feature");

    const before = await page.evaluate(() =>
      localStorage.getItem("tapy.workspace.v3")
    );
    await page.evaluate(() => {
      const file = new File(["not really an image"], "photo.png", {
        type: "image/png",
      });
      const dt = new DataTransfer();
      dt.items.add(file);
      const editorArea = document.querySelector(
        'textarea[data-matrix-layer="textarea"]'
      );
      editorArea?.dispatchEvent(
        new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })
      );
    });
    await expect(
      page.getByText(/Only \.tapy or text files can be dropped\.|Nur \.tapy- oder Textdateien/)
    ).toBeVisible({ timeout: 3000 });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => localStorage.getItem("tapy.workspace.v3"))).toBe(
      before
    );
  });

  test("uses the active folder and imports multiple accepted files", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Drag and drop file import is primarily a desktop feature");

    // openEditor() re-seeds the default workspace on every navigation, so add
    // the extra folder in a second init script that runs after its seed.
    await page.addInitScript(() => {
      const workspace = JSON.parse(
        localStorage.getItem("tapy.workspace.v3") || "{}"
      );
      workspace.folders = [
        ...(workspace.folders || []),
        { id: "folder-work", name: "Work", isCollapsed: false, createdAt: 1 },
      ];
      workspace.sheets = workspace.sheets.map((sheet: { id: string }) =>
        sheet.id === "e2e-sheet-1" ? { ...sheet, folderId: "folder-work" } : sheet
      );
      localStorage.setItem("tapy.workspace.v3", JSON.stringify(workspace));
    });
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('textarea[data-matrix-layer="textarea"]');

    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.items.add(new File(["first"], "first_drop.txt", { type: "text/plain" }));
      dt.items.add(new File(["second"], "second_drop.txt", { type: "text/plain" }));
      const editorArea = document.querySelector(
        'textarea[data-matrix-layer="textarea"]'
      );
      editorArea?.dispatchEvent(
        new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })
      );
    });
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const workspace = JSON.parse(
            localStorage.getItem("tapy.workspace.v3") || "{}"
          ) as {
            sheets: ReadonlyArray<{ title: string; folderId: string }>;
          };
          return workspace.sheets
            .filter((sheet) => sheet.title.includes("drop"))
            .map((sheet) => `${sheet.title}:${sheet.folderId}`)
            .sort();
        })
      )
      .toEqual(["first_drop:folder-work", "second_drop:folder-work"]);
  });
});
