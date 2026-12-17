import { test, expect } from "@playwright/test";

const modifier = process.platform === "darwin" ? "Meta" : "Control";

test.describe("Core Keyboard Shortcuts & Accessibility Navigation (E2E)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
  });

  test("opens command search dialog via Modifier+K", async ({ page }) => {
    await page.keyboard.press(`${modifier}+k`);
    const searchModal = page.locator('[role="dialog"]');
    await expect(searchModal).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
    await expect(searchModal).not.toBeVisible();
  });

  test("opens settings dialog via Modifier+,", async ({ page }) => {
    await page.keyboard.press(`${modifier}+,`);
    const settingsDialog = page.locator('[role="dialog"]');
    await expect(settingsDialog).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
    await expect(settingsDialog).not.toBeVisible();
  });

  test("creates a new sheet via Modifier+N and updates tab list", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Desktop tab bar is tested in desktop viewports");

    const tablist = page.locator('div[role="tablist"]');
    await expect(tablist).toBeVisible();

    const initialTabsCount = await page.locator('[role="tab"]').count();

    await page.keyboard.press(`${modifier}+n`);
    await page.waitForTimeout(300);

    const newTabsCount = await page.locator('[role="tab"]').count();
    expect(newTabsCount).toBe(initialTabsCount + 1);
  });

  test("supports WAI-ARIA roving tabindex navigation across tabs", async ({
    page,
    isMobile,
  }) => {
    test.skip(Boolean(isMobile), "Tab roving tabindex is active on desktop tabs");

    // Create a second tab so at least 2 tabs exist
    await page.keyboard.press(`${modifier}+n`);
    await page.waitForTimeout(300);

    const tabs = page.locator('[role="tab"]');
    const count = await tabs.count();
    expect(count).toBeGreaterThanOrEqual(2);

    // Focus active tab
    const activeTab = page.locator('[role="tab"][aria-selected="true"]');
    await activeTab.focus();

    // ArrowRight to next tab
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(200);

    const newlyActiveTab = page.locator('[role="tab"][aria-selected="true"]');
    await expect(newlyActiveTab).toHaveAttribute("tabindex", "0");

    // ArrowLeft back
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(200);

    const returnedTab = page.locator('[role="tab"][aria-selected="true"]');
    await expect(returnedTab).toHaveAttribute("tabindex", "0");
  });

  test("toggles left sidebar via Modifier+/", async ({ page, isMobile }) => {
    test.skip(Boolean(isMobile), "Sidebar toggle via shortcut is tested on desktop");

    const sidebarAside = page.locator("aside").first();
    await expect(sidebarAside).toBeAttached();

    const initialWidth = await sidebarAside.evaluate((el) => el.getBoundingClientRect().width);

    await page.keyboard.press(`${modifier}+/`);
    await page.waitForTimeout(300);

    const toggledWidth = await sidebarAside.evaluate((el) => el.getBoundingClientRect().width);
    expect(toggledWidth !== initialWidth).toBe(true);
  });
});
