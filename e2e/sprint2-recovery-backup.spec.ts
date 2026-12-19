import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";
const WORKSPACE_KEY = "tapy.workspace.v3";
const TOMBSTONE_KEY = "tapy.workspace.tombstones.v1";
const SETTINGS_KEY = "tapy.settings.v2";

const TRASH_DELETED_AT = Date.now() - 1000;
const TOMBSTONE_DELETED_AT = Date.now() - 1000;

const history = [
  {
    id: "h1",
    timestamp: 100,
    title: "Alpha old",
    content: "1 + 1",
    characterCount: 5,
    wordCount: 3,
    editedBy: "Du",
  },
];

const workspace = {
  sheets: [
    {
      id: "alpha",
      title: "Alpha",
      content: "10 + 20",
      updatedAt: 123,
      folderId: "folder-work",
      history,
    },
    {
      id: "beta",
      title: "Beta",
      content: "2 + 2",
      updatedAt: 200,
      folderId: "folder-work",
    },
    {
      id: "trashy",
      title: "Trashed",
      content: "9 + 9",
      updatedAt: 456,
      folderId: "folder-work",
      deletedAt: TRASH_DELETED_AT,
      history,
    },
  ],
  folders: [
    {
      id: "folder-general",
      name: "Allgemein",
      isCollapsed: false,
      createdAt: 0,
    },
    { id: "folder-work", name: "Work", isCollapsed: true, createdAt: 5 },
  ],
  activeSheetId: "alpha",
  viewMode: "list",
  openTabSheetIds: ["alpha", "beta"],
  tags: [{ id: "tag-tax", name: "Tax", color: "blue" }],
  revision: 17,
};

const tombstones = [{ id: "gone", deletedAt: TOMBSTONE_DELETED_AT }];
const settings = { language: "en", decimalPlaces: 3, autoBackups: true };

async function seed(page: Page): Promise<void> {
  await page.addInitScript(
    ({ workspaceKey, tombstoneKey, settingsKey, state, stones, prefs }) => {
      if (localStorage.getItem(workspaceKey) === null) {
        localStorage.setItem(workspaceKey, JSON.stringify(state));
        localStorage.setItem(tombstoneKey, JSON.stringify(stones));
        localStorage.setItem(settingsKey, JSON.stringify(prefs));
      }
    },
    {
      workspaceKey: WORKSPACE_KEY,
      tombstoneKey: TOMBSTONE_KEY,
      settingsKey: SETTINGS_KEY,
      state: workspace,
      stones: tombstones,
      prefs: settings,
    }
  );
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

test.setTimeout(60_000);

test.describe("Sprint 2 — corrupt workspace recovery", () => {
  test("preserves corrupt JSON, downloads the raw backup, then resets only after confirmation", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop dialog workflow");
    const raw = '{"sheets": [{"id":"broken","title":';
    await page.addInitScript(
      ({ workspaceKey, settingsKey, rawPayload }) => {
        localStorage.setItem(workspaceKey, rawPayload);
        localStorage.setItem(settingsKey, JSON.stringify({ language: "en" }));
      },
      {
        workspaceKey: WORKSPACE_KEY,
        settingsKey: SETTINGS_KEY,
        rawPayload: raw,
      }
    );
    await page.goto("/app");

    const dialog = page.getByTestId("workspace-recovery-dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Workspace couldn’t be loaded");
    await expect
      .poll(async () =>
        page.evaluate((key) => localStorage.getItem(key), WORKSPACE_KEY)
      )
      .toBe(raw);
    const backupKey = await page.evaluate(() =>
      Object.keys(localStorage).find((key) =>
        key.startsWith("tapy.workspace.corrupted-backup-")
      )
    );
    expect(backupKey).toBeTruthy();
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        backupKey as string
      )
    ).toBe(raw);

    const [rawDownload] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: "Download raw backup" }).click(),
    ]);
    const rawPath = await rawDownload.path();
    expect(rawPath).not.toBeNull();
    expect(await readFile(rawPath as string, "utf8")).toBe(raw);

    await dialog.getByRole("button", { name: "Reset workspace" }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText("Reset workspace?");
    await confirm.getByRole("button", { name: "Reset workspace" }).click();
    await expect(dialog).toBeHidden();
    await expect
      .poll(async () =>
        page.evaluate((key) => localStorage.getItem(key), WORKSPACE_KEY)
      )
      .not.toBe(raw);
    const after = await page.evaluate((key) => {
      const parsed = JSON.parse(localStorage.getItem(key) ?? "null") as {
        sheets: unknown[];
      } | null;
      return parsed?.sheets.length ?? 0;
    }, WORKSPACE_KEY);
    expect(after).toBeGreaterThanOrEqual(1);
    expect(
      await page.evaluate(
        (key) => localStorage.getItem(key),
        backupKey as string
      )
    ).toBe(raw);
  });
});

test.describe("Sprint 2 — full workspace backup and import", () => {
  test("exports the full workspace, then imports it after a reset", async ({
    page,
    isMobile,
  }, testInfo) => {
    test.skip(Boolean(isMobile), "desktop settings dialog + file chooser");
    await seed(page);
    await page.keyboard.press(`${modifier}+,`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: "Export JSON" }).click(),
    ]);
    const backupPath = testInfo.outputPath("tapy-backup.json");
    await download.saveAs(backupPath);
    const backup = JSON.parse(await readFile(backupPath, "utf8")) as {
      kind: string;
      version: number;
      workspace: typeof workspace;
      tombstones: typeof tombstones;
      settings: { language: string; decimalPlaces: number };
    };
    expect(backup.kind).toBe("tapy-workspace-backup");
    expect(backup.version).toBe(1);
    expect(backup.workspace.sheets.map((s) => s.id)).toEqual([
      "alpha",
      "beta",
      "trashy",
    ]);
    expect(backup.workspace.sheets[0].history?.[0].content).toBe("1 + 1");
    expect(backup.workspace.sheets[2].deletedAt).toBe(TRASH_DELETED_AT);
    expect(backup.workspace.folders.map((f) => f.id)).toContain("folder-work");
    expect(backup.workspace.tags[0].name).toBe("Tax");
    expect(backup.workspace.openTabSheetIds).toEqual(["alpha", "beta"]);
    expect(backup.workspace.activeSheetId).toBe("alpha");
    expect(backup.workspace.revision).toBe(17);
    expect(backup.tombstones).toEqual(tombstones);
    expect(backup.settings.language).toBe("en");
    expect(backup.settings.decimalPlaces).toBe(3);

    await dialog.getByRole("button", { name: "Reset workspace" }).click();
    const confirm = page.getByRole("alertdialog");
    await confirm.getByRole("button", { name: "Reset workspace" }).click();
    await expect(confirm).toBeHidden();
    await expect
      .poll(async () =>
        page.evaluate((key) => {
          const parsed = JSON.parse(localStorage.getItem(key) ?? "null") as {
            sheets: Array<{ id: string }>;
          } | null;
          return parsed?.sheets.map((s) => s.id).join(",") ?? "";
        }, WORKSPACE_KEY)
      )
      .not.toContain("alpha");

    const fileInput = dialog.locator('input[type="file"]');
    await fileInput.setInputFiles(backupPath);
    await expect(page.getByText("Backup imported")).toBeVisible();

    const restored = await page.evaluate(
      ({ workspaceKey, tombstoneKey, settingsKey }) => ({
        workspace: JSON.parse(localStorage.getItem(workspaceKey) ?? "null") as {
          sheets: Array<{
            id: string;
            deletedAt?: number | null;
            history?: Array<{ content: string }>;
          }>;
          folders: Array<{ id: string }>;
          tags: Array<{ name: string }>;
          openTabSheetIds: string[];
          activeSheetId: string | null;
          revision: number;
        },
        tombstones: JSON.parse(
          localStorage.getItem(tombstoneKey) ?? "[]"
        ) as unknown[],
        settings: JSON.parse(localStorage.getItem(settingsKey) ?? "null") as {
          language: string;
          decimalPlaces: number;
        },
      }),
      {
        workspaceKey: WORKSPACE_KEY,
        tombstoneKey: TOMBSTONE_KEY,
        settingsKey: SETTINGS_KEY,
      }
    );
    expect(restored.workspace.sheets.map((s) => s.id)).toEqual([
      "alpha",
      "beta",
      "trashy",
    ]);
    expect(restored.workspace.sheets[2].deletedAt).toBe(TRASH_DELETED_AT);
    expect(restored.workspace.sheets[0].history?.[0].content).toBe("1 + 1");
    expect(restored.workspace.folders.map((f) => f.id)).toContain(
      "folder-work"
    );
    expect(restored.workspace.tags[0].name).toBe("Tax");
    expect(restored.workspace.openTabSheetIds).toEqual(["alpha", "beta"]);
    expect(restored.workspace.activeSheetId).toBe("alpha");
    expect(restored.workspace.revision).toBeGreaterThan(17);
    expect(restored.tombstones).toEqual(tombstones);
    expect(restored.settings.language).toBe("en");
    expect(restored.settings.decimalPlaces).toBe(3);
  });

  test("shows a visible error for an invalid import and leaves the workspace intact", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop settings dialog");
    await seed(page);
    const before = await page.evaluate(
      (key) => localStorage.getItem(key),
      WORKSPACE_KEY
    );
    await page.keyboard.press(`${modifier}+,`);
    const dialog = page.getByRole("dialog");
    await dialog.locator('input[type="file"]').setInputFiles({
      name: "broken.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"kind":"tapy-workspace-backup","version":1}'),
    });
    await expect(dialog.getByRole("alert")).toContainText(
      "Couldn’t import this backup"
    );
    expect(
      await page.evaluate((key) => localStorage.getItem(key), WORKSPACE_KEY)
    ).toBe(before);
  });
});
