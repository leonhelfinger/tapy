import fs from "node:fs";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

test.setTimeout(60_000);

interface SeedSheet {
  readonly id: string;
  readonly title: string;
  readonly content: string;
  readonly updatedAt: number;
  readonly folderId: string;
  readonly deletedAt: null;
  readonly history?: ReadonlyArray<Record<string, unknown>>;
}

function seedSheet(
  id: string,
  title: string,
  content: string,
  updatedAt: number,
  history?: ReadonlyArray<Record<string, unknown>>
): SeedSheet {
  return {
    id,
    title,
    content,
    updatedAt,
    folderId: "folder-general",
    deletedAt: null,
    ...(history ? { history } : {}),
  };
}

function workspace(sheets: ReadonlyArray<SeedSheet>) {
  return {
    sheets,
    folders: [
      {
        id: "folder-general",
        name: "Allgemein",
        isCollapsed: false,
        createdAt: 0,
      },
    ],
    activeSheetId: sheets[0]?.id ?? null,
    viewMode: "list",
    openTabSheetIds: sheets[0] ? [sheets[0].id] : [],
    tags: [],
  };
}

/**
 * Writes the seed only when no workspace exists yet, so an explicit reload
 * during the test keeps the state written by the app (not the seed again).
 */
async function seedEnglishWorkspace(
  page: Page,
  sheets: ReadonlyArray<SeedSheet>
): Promise<void> {
  await page.addInitScript((initial) => {
    if (!window.localStorage.getItem("tapy.workspace.v3")) {
      window.localStorage.setItem("tapy.workspace.v3", JSON.stringify(initial));
    }
    if (!window.localStorage.getItem("tapy.settings.v2")) {
      window.localStorage.setItem(
        "tapy.settings.v2",
        JSON.stringify({ language: "en" })
      );
    }
  }, workspace(sheets));
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

async function readWorkspace(page: Page) {
  return page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("tapy.workspace.v3") ?? "{}")
  );
}

test.describe("Sprint 1 — workspace data safety", () => {
  test("keeps a new sheet from tab 1 when a stale tab 2 edits an existing sheet", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop tab workflow");
    await seedEnglishWorkspace(page, [
      seedSheet("alpha", "Alpha", "one", 1_700_000_000_000),
    ]);

    const secondTab = await page.context().newPage();
    await secondTab.goto("/app");
    await secondTab.waitForSelector('textarea[data-matrix-layer="textarea"]');

    await page.keyboard.press(`${modifier}+n`);
    const composer = page.getByRole("dialog");
    await expect(composer).toBeVisible();
    await composer.locator("input").first().fill("From Page 1");
    await composer.locator("button").last().click();
    await expect(composer).toBeHidden();

    await expect
      .poll(async () =>
        (await readWorkspace(page)).sheets.map(
          (sheet: { title: string }) => sheet.title
        )
      )
      .toContain("From Page 1");

    // Let tab 2 process the storage event / BroadcastChannel message before
    // it starts writing from its stale cache. Before QA-01 this was lost.
    await secondTab.waitForTimeout(400);
    await secondTab
      .locator('textarea[data-matrix-layer="textarea"]')
      .fill("changed by page 2");

    await expect
      .poll(async () => {
        const state = await readWorkspace(page);
        return state.sheets.find(
          (sheet: { id: string }) => sheet.id === "alpha"
        )?.content;
      })
      .toBe("changed by page 2");

    const merged = await readWorkspace(page);
    expect(
      merged.sheets.map((sheet: { title: string }) => sheet.title)
    ).toEqual(expect.arrayContaining(["From Page 1", "Alpha"]));
    expect(
      merged.sheets.find((sheet: { id: string }) => sheet.id === "alpha")
        .content
    ).toBe("changed by page 2");
    expect(merged.revision).toBeGreaterThan(0);

    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
    const afterReload = await readWorkspace(page);
    expect(
      afterReload.sheets.map((sheet: { title: string }) => sheet.title)
    ).toEqual(expect.arrayContaining(["From Page 1", "Alpha"]));

    await page
      .getByRole("button", { name: "My sheets", exact: true })
      .first()
      .click();
    await expect(page.locator("body")).toContainText("From Page 1");
    await expect(page.locator("body")).toContainText("Alpha");
    await secondTab.close();
  });

  test("shows a persistent quota warning and downloads a recovery backup from memory", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop download event");
    await seedEnglishWorkspace(page, [
      seedSheet("alpha", "Alpha", "one", 1_700_000_000_000),
    ]);

    await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      (
        window as unknown as { __tapyOriginalSetItem?: typeof original }
      ).__tapyOriginalSetItem = original;
      Storage.prototype.setItem = function (key: string, value: string) {
        if (key === "tapy.workspace.v3") {
          throw new DOMException("QuotaExceededError", "QuotaExceededError");
        }
        return original.call(this, key, value);
      };
    });

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await textarea.fill("unsaved recovery text");
    const warning = page.getByTestId("persistence-warning");
    await expect(warning).toBeVisible();
    await expect(warning).toContainText("Changes aren’t being saved");
    expect((await readWorkspace(page)).sheets[0].content).toBe("one");

    // The fact that the warning survived a second edit proves it is not a toast.
    await textarea.fill("unsaved recovery text 2");
    await expect(warning).toBeVisible();
    await expect(textarea).toHaveValue("unsaved recovery text 2");

    const downloadPromise = page.waitForEvent("download");
    await warning.getByRole("button").click();
    const download = await downloadPromise;
    const filePath = await download.path();
    expect(filePath).not.toBeNull();
    const payload = JSON.parse(fs.readFileSync(filePath as string, "utf8"));

    expect(payload.kind).toBe("tapy-workspace-recovery");
    expect(payload.workspace.sheets[0].content).toBe("unsaved recovery text 2");
    expect(Array.isArray(payload.tombstones)).toBe(true);
    expect(payload.workspace.folders.length).toBeGreaterThan(0);

    // Once a normal save succeeds again the warning disappears.
    await page.evaluate(() => {
      const original = (
        window as unknown as {
          __tapyOriginalSetItem?: typeof Storage.prototype.setItem;
        }
      ).__tapyOriginalSetItem;
      if (original) Storage.prototype.setItem = original;
    });
    await textarea.fill("saved again");
    await expect(warning).toHaveCount(0);
    expect((await readWorkspace(page)).sheets[0].content).toBe("saved again");
  });

  test("History Drawer restore restores the title and snapshots the replaced version", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop tab/drawer workflow");
    await seedEnglishWorkspace(page, [
      seedSheet("alpha", "Alpha", "999", 3_000, [
        {
          id: "h-old",
          timestamp: 1_000,
          title: "Old Alpha",
          content: "2 + 2",
          characterCount: 5,
          wordCount: 3,
          editedBy: "Du",
        },
        {
          id: "h-older",
          timestamp: 900,
          title: "Older Alpha",
          content: "3 + 3",
          characterCount: 5,
          wordCount: 3,
          editedBy: "Du",
        },
      ]),
    ]);

    await page
      .getByRole("button", { name: "My sheets", exact: true })
      .first()
      .click();
    await page.getByRole("button", { name: "Alpha – Sheet actions" }).click();
    await page.getByRole("menuitem", { name: "History" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Restore" }).click({ force: true });

    await expect
      .poll(async () => (await readWorkspace(page)).sheets[0].content)
      .toBe("3 + 3");
    const restored = await readWorkspace(page);
    expect(restored.sheets[0].title).toBe("Older Alpha");
    expect(
      restored.sheets[0].history.some(
        (entry: { content: string; title: string }) =>
          entry.content === "999" && entry.title === "Alpha"
      )
    ).toBe(true);
  });
});
