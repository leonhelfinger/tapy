import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface SeedSheet {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly updatedAt: number;
  readonly folderId: string;
  readonly deletedAt: null;
}

const SHEET: SeedSheet = {
  id: "alpha",
  title: "Alpha",
  content: "1234.56\n1234.56 USD",
  updatedAt: 1_700_000_000_000,
  folderId: "folder-general",
  deletedAt: null,
};

function workspace(content: string) {
  return {
    sheets: [{ ...SHEET, content }],
    folders: [
      {
        id: "folder-general",
        name: "Allgemein",
        isCollapsed: false,
        createdAt: 0,
      },
    ],
    activeSheetId: "alpha",
    viewMode: "list",
    openTabSheetIds: ["alpha"],
    tags: [],
  };
}

async function seed(
  page: Page,
  settings: Record<string, unknown>,
  content: string
): Promise<void> {
  await page.addInitScript(
    ({ initialSettings, initialWorkspace }) => {
      window.localStorage.setItem(
        "tapy.settings.v2",
        JSON.stringify(initialSettings)
      );
      window.localStorage.setItem(
        "tapy.workspace.v3",
        JSON.stringify(initialWorkspace)
      );
    },
    { initialSettings: settings, initialWorkspace: workspace(content) }
  );
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

test.describe("Sprint 1 — result click actions", () => {
  test("copies machine-readable numbers in the German number format", async ({
    page,
    context,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop clipboard permission");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await seed(
      page,
      { language: "de", answerClickAction: "copy" },
      SHEET.content
    );

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await textarea.fill("1234.56\n1234.56 USD");
    await page.waitForTimeout(250);
    const results = page.locator('button[aria-label^="Ergebnisspalte"]');
    await expect(results).toHaveCount(2);

    await page.evaluate(() => navigator.clipboard.writeText("SENTINEL"));
    await results.nth(0).click();
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "1234.56"
    );

    await page.evaluate(() => navigator.clipboard.writeText("SENTINEL"));
    await results.nth(1).click();
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "1234.56 USD"
    );
  });

  test("does not copy when answerClickAction is nothing", async ({
    page,
    context,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop clipboard permission");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await seed(
      page,
      { language: "de", answerClickAction: "nothing" },
      SHEET.content
    );

    const results = page.locator('button[aria-label^="Ergebnisspalte"]');
    await expect(results).toHaveCount(2);
    await page.evaluate(() => navigator.clipboard.writeText("SENTINEL"));
    await results.nth(0).click();
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      "SENTINEL"
    );
  });

  test("inserts a line reference when answerClickAction is insert-reference", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop editor cursor workflow");
    await seed(
      page,
      { language: "de", answerClickAction: "insert-reference" },
      "10\n20"
    );

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await textarea.fill("10\n20");
    await page.waitForTimeout(200);
    await textarea.evaluate((element: HTMLTextAreaElement) => {
      element.focus();
      element.setSelectionRange(0, 0);
    });
    await page.locator('button[aria-label^="Ergebnisspalte"]').nth(1).click();
    await page.waitForTimeout(250);
    await expect(textarea).toHaveValue("line 210\n20");
  });
});
