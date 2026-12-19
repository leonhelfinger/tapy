import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

const workspace = {
  sheets: [
    {
      id: "alpha",
      title: "Alpha",
      content: "10 + 20",
      updatedAt: Date.now(),
      folderId: "folder-general",
      history: [
        {
          id: "h1",
          timestamp: Date.now() - 1000,
          title: "Alpha",
          content: "1 + 1",
          characterCount: 5,
          wordCount: 3,
        },
      ],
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
  revision: 2,
};

async function seed(page: Page): Promise<void> {
  await page.addInitScript(
    ({ state }) => {
      if (localStorage.getItem("tapy.workspace.v3") === null) {
        localStorage.setItem("tapy.workspace.v3", JSON.stringify(state));
        localStorage.setItem(
          "tapy.settings.v2",
          JSON.stringify({ language: "en" })
        );
      }
    },
    { state: workspace }
  );
  await page.goto("/app");
  await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
}

test.setTimeout(60_000);

test.describe("Sprint 2 — localization", () => {
  test("switches html lang, engine errors, history and command search to Spanish", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "desktop dialog and results");
    await seed(page);
    await expect
      .poll(async () => page.evaluate(() => document.documentElement.lang))
      .toBe("en");

    await page.keyboard.press(`${modifier}+,`);
    const settingsDialog = page.getByRole("dialog");
    await settingsDialog.getByRole("combobox").first().click();
    await page.getByRole("option", { name: "Español (es)" }).click();
    await expect
      .poll(async () => page.evaluate(() => document.documentElement.lang))
      .toBe("es");
    await page.keyboard.press("Escape");
    await expect(settingsDialog).toBeHidden();

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    await textarea.fill("1 / 0");
    await expect(
      page.locator('button[aria-label*="No se permite dividir entre 0"]')
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Mis hojas", exact: true })
      .first()
      .click();
    await page
      .getByRole("button", { name: "Alpha – Acciones de hoja" })
      .click();
    await page.getByRole("menuitem", { name: "Historial" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Novedades e historial")).toBeVisible();
    await expect(drawer.getByText("Estadísticas:")).toBeVisible();
    await expect(drawer.getByText("palabras").first()).toBeVisible();
    await page.keyboard.press("Escape");

    await page.keyboard.press(`${modifier}+k`);
    await expect(page.getByPlaceholder("Buscar hojas...")).toBeVisible();
    await page.keyboard.press("Escape");
  });
});
