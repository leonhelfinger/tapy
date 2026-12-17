import type { Page } from "@playwright/test";

const WORKSPACE_KEY = "tapy.workspace.v3";

/**
 * Tapy starts with an empty workspace by design. These specs exercise the
 * editor, so they seed one sheet before the app boots and then open it.
 */
export async function openEditor(page: Page): Promise<void> {
  const workspace = {
    sheets: [
      {
        id: "e2e-sheet-1",
        title: "Sheet 1",
        content: "1 + 1",
        updatedAt: 1_700_000_000_000,
        folderId: "folder-general",
        deletedAt: null,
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
    activeSheetId: "e2e-sheet-1",
    viewMode: "list",
    openTabSheetIds: ["e2e-sheet-1"],
    tags: [],
  };

  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, JSON.stringify(value));
    },
    { key: WORKSPACE_KEY, value: workspace }
  );
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}
