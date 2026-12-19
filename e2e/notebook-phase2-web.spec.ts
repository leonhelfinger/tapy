import { expect, test } from "@playwright/test";
import { openEditor } from "./seed-workspace";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

test.describe("Notebook Phase 2 — web guard", () => {
  test("shows the desktop-only Notebook section without starting Tauri notebook storage", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop settings dialog");
    await openEditor(page);
    const workspaceBefore = await page.evaluate(() =>
      localStorage.getItem("tapy.workspace.v3")
    );
    await page.keyboard.press(`${modifier}+,`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const section = page.getByTestId("notebook-settings-section");
    await expect(section).toBeVisible();
    await expect(
      section.getByText(
        "Notizbuchordner sind in der macOS-Desktop-App verfügbar."
      )
    ).toBeVisible();
    await expect(
      section.getByRole("button", { name: "Choose Notebook Folder…" })
    ).toHaveCount(0);
    await expect(page.getByTestId("notebook-sidebar-indicator")).toHaveCount(0);
    await expect(page.getByTestId("notebook-conflict-banner")).toHaveCount(0);

    const notebookState = await page.evaluate(() => ({
      config: localStorage.getItem("tapy.notebook.config.v1"),
      backup: localStorage.getItem("tapy.notebook.local-backup.v1"),
      workspace: localStorage.getItem("tapy.workspace.v3"),
    }));
    expect(notebookState.config).toBeNull();
    expect(notebookState.backup).toBeNull();
    expect(notebookState.workspace).toBe(workspaceBefore);
  });
});
