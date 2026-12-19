import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";
const history = [
  {
    id: "h1",
    timestamp: 100,
    title: "Alpha",
    content: "1 + 1",
    characterCount: 5,
    wordCount: 3,
  },
];
const workspace = {
  sheets: [
    {
      id: "alpha",
      title: "Alpha",
      content: "10 + 20",
      updatedAt: 1000,
      folderId: "folder-general",
      history,
    },
    {
      id: "beta",
      title: "Beta",
      content: "2 + 2",
      updatedAt: 3000,
      folderId: "folder-general",
    },
  ],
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
  revision: 3,
};

async function seed(page: Page): Promise<void> {
  await page.addInitScript(
    ({ state, prefs }) => {
      if (localStorage.getItem("tapy.workspace.v3") === null) {
        localStorage.setItem("tapy.workspace.v3", JSON.stringify(state));
        localStorage.setItem("tapy.settings.v2", JSON.stringify(prefs));
      }
    },
    {
      state: workspace,
      prefs: { language: "en", autoBackups: true, sortSheetsBy: "updated" },
    }
  );
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

test.setTimeout(60_000);

test.describe("Sprint 2 — settings and folders", () => {
  test("removes dead controls, sorts My Sheets by title and localizes composer labels", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop settings dialog");
    await seed(page);
    await page.keyboard.press(`${modifier}+,`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Dates & Times was an entire tab of inert controls.
    await expect(
      dialog.getByRole("button", { name: "Dates & Times", exact: true })
    ).toHaveCount(0);

    await dialog.getByRole("button", { name: "Editing", exact: true }).click();
    await expect(dialog.getByText("Use QuickOperators")).toHaveCount(0);

    await dialog.getByRole("button", { name: "Behavior", exact: true }).click();
    await expect(dialog.getByText("On launch")).toHaveCount(0);
    const sortTrigger = dialog.getByRole("combobox").first();
    await sortTrigger.click();
    await page.getByRole("option", { name: "Title (A–Z)" }).click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const prefs = JSON.parse(
            localStorage.getItem("tapy.settings.v2") ?? "{}"
          ) as {
            sortSheetsBy?: string;
          };
          return prefs.sortSheetsBy;
        })
      )
      .toBe("title");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await page
      .getByRole("button", { name: "My sheets", exact: true })
      .first()
      .click();
    const rowActions = page.locator('button[aria-label$="Sheet actions"]');
    await expect(rowActions).toHaveCount(2);
    await expect
      .poll(async () =>
        rowActions.evaluateAll((els) =>
          els.map((el) => el.getAttribute("aria-label"))
        )
      )
      .toEqual(["Alpha – Sheet actions", "Beta – Sheet actions"]);

    await page.keyboard.press(`${modifier}+n`);
    const composer = page.getByRole("dialog");
    await expect(composer).toBeVisible();
    await expect(
      composer.getByRole("combobox", { name: "Move to folder" })
    ).toContainText("General");
    await expect(composer.getByText("Allgemein", { exact: true })).toHaveCount(
      0
    );
    await expect(composer.getByText("+ Tag", { exact: true })).toBeVisible();
    await expect(composer.getByText("+ + Tag", { exact: true })).toHaveCount(0);
  });

  test("toggling automatic backups stops history snapshots and duplicate titles use the active locale", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop settings + text entry");
    await seed(page);
    await page.keyboard.press(`${modifier}+,`);
    const dialog = page.getByRole("dialog");
    const autoBackups = dialog.getByRole("switch").first();
    await autoBackups.click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const prefs = JSON.parse(
            localStorage.getItem("tapy.settings.v2") ?? "{}"
          ) as {
            autoBackups?: boolean;
          };
          return prefs.autoBackups;
        })
      )
      .toBe(false);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await textarea.fill("10 + 20 + 5");
    await page.waitForTimeout(650);
    const historyLength = await page.evaluate(() => {
      const state = JSON.parse(
        localStorage.getItem("tapy.workspace.v3") ?? "null"
      ) as {
        sheets: Array<{ id: string; history?: unknown[] }>;
      } | null;
      return state?.sheets.find((sheet) => sheet.id === "alpha")?.history
        ?.length;
    });
    expect(historyLength).toBe(1);

    await page
      .getByRole("button", { name: "My sheets", exact: true })
      .first()
      .click();
    await page.getByRole("button", { name: "Alpha – Sheet actions" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const state = JSON.parse(
            localStorage.getItem("tapy.workspace.v3") ?? "null"
          ) as {
            sheets: Array<{ title: string }>;
          } | null;
          return state?.sheets.map((sheet) => sheet.title).join("|") ?? "";
        })
      )
      .toContain("Alpha (Copy)");
  });
});
