import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

async function seed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    if (localStorage.getItem("tapy.workspace.v3") !== null) return;
    localStorage.setItem(
      "tapy.workspace.v3",
      JSON.stringify({
        sheets: [
          {
            id: "alpha",
            title: "Alpha",
            content: "10 + 20",
            updatedAt: Date.now(),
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
        revision: 1,
      })
    );
    localStorage.setItem(
      "tapy.settings.v2",
      JSON.stringify({ language: "en" })
    );
  });
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

test.setTimeout(60_000);

test.describe("Sprint 2 — shortcut, zoom and no-op polish", () => {
  test("modal dialogs and the composer block background shortcuts, and ⌘K still toggles search", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop shortcuts");
    await seed(page);

    const viewport = await page
      .locator('meta[name="viewport"]')
      .getAttribute("content");
    expect(viewport).not.toContain("maximum-scale");
    expect(viewport).not.toContain("user-scalable=no");

    await page.keyboard.press(`${modifier}+n`);
    const composer = page.getByRole("dialog");
    await expect(composer).toBeVisible();

    // While the composer is open, background shortcuts must not open anything.
    await page.keyboard.press(`${modifier}+k`);
    await expect(page.getByPlaceholder("Search sheets...")).toHaveCount(0);
    await page.keyboard.press(`${modifier}+,`);
    await expect(
      page.getByRole("button", { name: "Behavior", exact: true })
    ).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(composer).toBeHidden();

    await page.keyboard.press(`${modifier}+k`);
    const search = page.getByRole("dialog");
    await expect(search.getByPlaceholder("Search sheets...")).toBeVisible();
    await expect(search.getByText("Copy link", { exact: true })).toHaveCount(0);
    await expect(search.getByText("⌘ L", { exact: true })).toHaveCount(0);
    // ⌘K toggles the command search closed.
    await page.keyboard.press(`${modifier}+k`);
    await expect(search).toBeHidden();

    // A settings modal also blocks the search shortcut and all other commands.
    await page.keyboard.press(`${modifier}+,`);
    const settings = page.getByRole("dialog");
    await expect(settings).toBeVisible();
    await page.keyboard.press(`${modifier}+k`);
    await expect(page.getByPlaceholder("Search sheets...")).toHaveCount(0);
    await page.keyboard.press(`${modifier}+n`);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(settings).toBeHidden();
  });
});
