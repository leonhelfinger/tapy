import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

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

async function seedWorkspace(
  page: Page,
  settings: Record<string, unknown>,
  initialWorkspace: Record<string, unknown>
): Promise<void> {
  await page.addInitScript(
    ({ initialSettings, nextWorkspace }) => {
      window.localStorage.setItem(
        "tapy.settings.v2",
        JSON.stringify(initialSettings)
      );
      window.localStorage.setItem(
        "tapy.workspace.v3",
        JSON.stringify(nextWorkspace)
      );
    },
    { initialSettings: settings, nextWorkspace: initialWorkspace }
  );
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

async function seed(
  page: Page,
  settings: Record<string, unknown>,
  content: string
): Promise<void> {
  await seedWorkspace(page, settings, workspace(content));
}

function twoSheetWorkspace() {
  return {
    ...workspace("alpha only"),
    sheets: [
      { ...SHEET, id: "alpha", title: "Alpha", content: "alpha only" },
      { ...SHEET, id: "beta", title: "Beta", content: "beta only" },
    ],
    activeSheetId: "alpha",
    openTabSheetIds: ["alpha"],
  };
}

test.describe("Sprint 1 — result click actions", () => {
  test("copies machine-readable numbers in the German number format", async ({
    page,
    context,
    isMobile,
    browserName,
  }) => {
    test.skip(Boolean(isMobile), "desktop clipboard permission");
    test.skip(
      browserName !== "chromium",
      "clipboard permission API is Chromium-only"
    );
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
    browserName,
  }) => {
    test.skip(Boolean(isMobile), "desktop clipboard permission");
    test.skip(
      browserName !== "chromium",
      "clipboard permission API is Chromium-only"
    );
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
    await expect(textarea).toHaveValue("line 2 10\n20");
  });
});

test.describe("Sprint 1 — mobile 390px regressions", () => {
  test("composer fits the 390x844 viewport and can still create a sheet", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "mobile viewport only");
    await seed(page, { language: "de" }, "10\n20");

    await page.keyboard.press(`${modifier}+n`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);

    await dialog.locator("input").first().fill("Mobile sheet");
    await dialog.locator("button").last().click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = window.localStorage.getItem("tapy.workspace.v3");
          return raw
            ? (
                JSON.parse(raw) as { sheets: Array<{ title: string }> }
              ).sheets.map((sheet) => sheet.title)
            : [];
        })
      )
      .toContain("Mobile sheet");
  });

  test("Settings fits the 390x844 viewport and its category select changes sections", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "mobile viewport only");
    await seed(page, { language: "en" }, "10\n20");

    await page.keyboard.press(`${modifier}+,`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);

    const select = page.locator("#tapy-settings-category");
    await expect(select).toBeVisible();
    await select.selectOption("editing");
    await expect(
      dialog.getByRole("heading", { name: "Editing" })
    ).toBeVisible();
    await expect(dialog.getByText("Pad operators with spaces")).toBeVisible();
  });
});

test.describe("Sprint 1 — command search and rename", () => {
  test("filters the preview and opens the matching sheet with keyboard only", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop tab bar assertion");
    await seedWorkspace(page, { language: "en" }, twoSheetWorkspace());

    await page.keyboard.press(`${modifier}+k`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const input = page.locator("[data-palette-input]");
    await expect(input).toBeFocused();
    await expect(dialog.locator("pre")).toContainText("alpha only");

    await page.keyboard.press("ArrowDown");
    await expect(dialog.locator("pre")).toContainText("beta only");
    await page.keyboard.press("ArrowUp");
    await expect(dialog.locator("pre")).toContainText("alpha only");
    await page.keyboard.press("End");
    await expect(dialog.locator("pre")).toContainText("beta only");
    await page.keyboard.press("Home");
    await expect(dialog.locator("pre")).toContainText("alpha only");

    await input.fill("Beta");
    // Before QA-07 the preview stayed on the unfiltered sheets[0] (Alpha).
    await expect(dialog.locator("pre")).toContainText("beta only");
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(
      page.locator('[role="tab"][aria-selected="true"]')
    ).toContainText("Beta");
    await expect(
      page.locator('textarea[data-matrix-layer="textarea"]')
    ).toHaveValue("beta only");
  });

  test("renames the clicked row even when another sheet is active", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop rows and dialog");
    await seedWorkspace(page, { language: "en" }, twoSheetWorkspace());

    await page
      .getByRole("button", { name: "My sheets", exact: true })
      .first()
      .click();
    await page.getByRole("button", { name: "Beta – Sheet actions" }).click();
    await page.getByRole("menuitem", { name: "Rename" }).click();

    const dialog = page.getByRole("dialog");
    const titleInput = dialog.locator("input");
    await expect(titleInput).toHaveValue("Beta");
    await titleInput.fill("Beta Renamed");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = window.localStorage.getItem("tapy.workspace.v3");
          return raw
            ? (
                JSON.parse(raw) as {
                  sheets: Array<{ id: string; title: string }>;
                }
              ).sheets.map((sheet) => `${sheet.id}:${sheet.title}`)
            : [];
        })
      )
      .toEqual(["alpha:Alpha", "beta:Beta Renamed"]);
  });
});
