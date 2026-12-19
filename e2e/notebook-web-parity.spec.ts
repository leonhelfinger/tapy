import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { openEditor } from "./seed-workspace";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

async function seedEnglish(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "tapy.settings.v2",
      JSON.stringify({ language: "en" })
    );
  });
}

async function forceNoFileSystemAccess(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      Object.defineProperty(window, "showDirectoryPicker", {
        configurable: true,
        writable: true,
        value: undefined,
      });
    } catch {
      // If a browser makes the property non-configurable, runtime detection
      // still checks typeof === "function".
      try {
        delete (window as unknown as { showDirectoryPicker?: unknown })
          .showDirectoryPicker;
      } catch {
        // ignore
      }
    }
  });
}

async function openNotebookSettings(page: Page) {
  await page.keyboard.press(`${modifier}+,`);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const section = page.getByTestId("notebook-settings-section");
  await expect(section).toBeVisible();
  return { dialog, section };
}

async function activeSheetContent(page: Page): Promise<string> {
  return page.evaluate(() => {
    const raw = window.localStorage.getItem("tapy.workspace.v3");
    if (!raw) return "";
    const state = JSON.parse(raw) as {
      sheets: Array<{ id: string; content: string }>;
      activeSheetId: string | null;
    };
    return (
      state.sheets.find((sheet) => sheet.id === state.activeSheetId)?.content ??
      ""
    );
  });
}

test.describe("Notebook Phase 4/5 — web parity", () => {
  test("Safari/Firefox fallback: browser-stored label, migrate, ZIP export/import and corrupt rejection", async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(90_000);
    await seedEnglish(page);
    await forceNoFileSystemAccess(page);
    await openEditor(page);
    const { dialog, section } = await openNotebookSettings(page);

    await expect(section).toHaveAttribute("data-notebook-runtime", "indexeddb");
    const storageLabel = section.getByTestId("notebook-browser-storage-label");
    await expect(storageLabel).toBeVisible();
    await expect(storageLabel).toContainText("Stored in browser · not synced");
    await expect(
      section.getByText(
        "This browser has no folder access. Notebooks are stored in this browser only — not synced."
      )
    ).toBeVisible();
    await expect(
      section.getByRole("button", { name: "Choose Notebook Folder…" })
    ).toHaveCount(0);
    await expect(
      section.getByRole("button", {
        name: "Migrate Workspace to Browser Storage",
      })
    ).toBeVisible();
    await expect(page.getByTestId("notebook-sidebar-indicator")).toHaveCount(0);

    await section
      .getByRole("button", { name: "Migrate Workspace to Browser Storage" })
      .click();
    await expect(
      section.getByRole("button", { name: "Check Now" })
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      section.getByTestId("notebook-browser-storage-label")
    ).toContainText("Stored in browser · not synced");
    if (!isMobile) {
      const indicator = page.getByTestId("notebook-sidebar-indicator");
      await expect(indicator).toBeVisible();
      await expect(indicator).toHaveAttribute(
        "data-notebook-backend",
        "indexeddb"
      );
      await expect(indicator).toContainText("Stored in browser · not synced");
    }
    await expect(page.getByTestId("notebook-conflict-banner")).toHaveCount(0);

    const downloadPromise = page.waitForEvent("download");
    await section
      .getByRole("button", { name: "Export Notebook (.zip)" })
      .click();
    const download = await downloadPromise;
    // Chromium keeps spaces; WebKit on Linux sanitizes them to underscores.
    expect(download.suggestedFilename()).toMatch(/^Browser[ _]Notebook\.zip$/);
    const downloadPath = await download.path();
    expect(downloadPath).not.toBeNull();
    if (!downloadPath) return;

    const archive = unzipSync(new Uint8Array(await readFile(downloadPath)));
    const names = Object.keys(archive).sort();
    expect(names).toContain(".tapy/notebook.json");
    expect(names).toContain(".tapy/tombstones.json");
    const noteName = names.find(
      (name) => name.endsWith(".tapy") && !name.startsWith(".tapy/")
    );
    expect(noteName).toBeTruthy();
    if (!noteName) return;
    const originalNote = strFromU8(archive[noteName]);
    expect(originalNote).toContain("1 + 1");

    const modified = {
      ...archive,
      [noteName]: strToU8(originalNote.replace("1 + 1", "6 * 7")),
    };
    const tempDir = await mkdtemp(join(tmpdir(), "tapy-notebook-web-"));
    const importPath = join(tempDir, "updated.zip");
    await writeFile(importPath, zipSync(modified, { level: 6 }));

    await page.getByTestId("notebook-zip-input").setInputFiles(importPath);
    await expect.poll(async () => activeSheetContent(page)).toContain("6 * 7");
    await expect(
      section.getByRole("button", { name: "Check Now" })
    ).toBeVisible();
    await expect(page.getByTestId("notebook-zip-error")).toHaveCount(0);

    const beforeBad = await activeSheetContent(page);
    const badPath = join(tempDir, "broken.zip");
    await writeFile(badPath, "definitely not a zip archive");
    await page.getByTestId("notebook-zip-input").setInputFiles(badPath);
    const error = section.getByTestId("notebook-zip-error");
    await expect(error).toBeVisible();
    await expect(error).toContainText("Import failed");
    await expect(error).toContainText("existing data was not changed");
    expect(await activeSheetContent(page)).toBe(beforeBad);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(
      page.locator('textarea[data-matrix-layer="textarea"]')
    ).toHaveValue("6 * 7");
  });

  test("Chromium FSA capability: folder UI appears when picker is mocked and cancelling the picker is harmless", async ({
    page,
    browserName,
  }, testInfo) => {
    test.skip(
      browserName !== "chromium" || testInfo.project.name !== "chromium",
      "Chromium desktop mocked FSA capability check (headless pickers are restricted)"
    );
    await seedEnglish(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "showDirectoryPicker", {
        configurable: true,
        writable: true,
        value: async () => {
          throw new DOMException(
            "Picker blocked in headless test",
            "AbortError"
          );
        },
      });
    });
    await openEditor(page);
    const { section } = await openNotebookSettings(page);

    await expect(section).toHaveAttribute("data-notebook-runtime", "fsa");
    await expect(
      section.getByText(
        "Keep sheets as .tapy files in a folder on this device using the File System Access API."
      )
    ).toBeVisible();
    await expect(
      section.getByRole("button", { name: "Choose Notebook Folder…" })
    ).toBeVisible();
    await expect(
      section.getByTestId("notebook-browser-storage-label")
    ).toHaveCount(0);
    await expect(
      section.getByRole("button", { name: "Export Notebook (.zip)" })
    ).toHaveCount(0);
    await expect(
      section.getByRole("button", { name: "Import Notebook (.zip)" })
    ).toBeVisible();

    // Cancelling the picker must not throw, clear the workspace or alter state.
    const workspaceBefore = await page.evaluate(() =>
      localStorage.getItem("tapy.workspace.v3")
    );
    await section
      .getByRole("button", { name: "Choose Notebook Folder…" })
      .click();
    await expect(section).toHaveAttribute("data-notebook-runtime", "fsa");
    await expect(page.getByTestId("notebook-recovery-panel")).toHaveCount(0);
    await expect(
      page.getByTestId("notebook-browser-storage-label")
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => localStorage.getItem("tapy.workspace.v3"))
    ).toBe(workspaceBefore);
    expect(
      await page.evaluate(() => localStorage.getItem("tapy.notebook.config.v1"))
    ).toBeNull();
  });
});
