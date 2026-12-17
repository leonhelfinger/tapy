import { test, expect } from "@playwright/test";

test.describe("Matrix 4-Layer Scroll Parity & Alignment (E2E)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/app");
    await page.waitForSelector('textarea[data-matrix-layer="textarea"]');
  });

  test("synchronizes scrollTop across Gutter, Textarea, Backdrop and Results over 500 lines", async ({
    page,
    isMobile,
  }) => {
    // In mobile view, the layout uses a single-pane tabs view rather than 4 parallel split columns
    test.skip(Boolean(isMobile), "4-layer parallel matrix is active in desktop workspace");

    const textarea = page.locator('textarea[data-matrix-layer="textarea"]');
    const gutter = page.locator('div[data-matrix-layer="gutter"]');
    const backdrop = page.locator('div[data-matrix-layer="backdrop"]');
    const results = page.locator('div[data-matrix-layer="results"]');

    await expect(textarea).toBeVisible();
    await expect(gutter).toBeVisible();
    await expect(backdrop).toBeVisible();
    await expect(results).toBeVisible();

    // 1. Generate 500 lines of mathematical expressions
    const lines = Array.from(
      { length: 500 },
      (_, i) => `item_${i + 1} = ${(i + 1) * 10} USD`
    ).join("\n");

    await textarea.fill(lines);

    // Wait for the calculation engine to process the lines
    await page.waitForTimeout(300);

    // 2. Scroll the textarea to the middle (~2000px)
    await textarea.evaluate((el) => {
      el.scrollTop = 2000;
      el.dispatchEvent(new Event("scroll"));
    });

    await page.waitForTimeout(100);

    const positions = await page.evaluate(() => {
      const ta = document.querySelector('textarea[data-matrix-layer="textarea"]');
      const gt = document.querySelector('div[data-matrix-layer="gutter"]');
      const bd = document.querySelector('div[data-matrix-layer="backdrop"]');
      const rs = document.querySelector('div[data-matrix-layer="results"]');

      return {
        taScrollTop: ta?.scrollTop ?? -1,
        gtScrollTop: gt?.scrollTop ?? -1,
        bdScrollTop: bd?.scrollTop ?? -1,
        rsScrollTop: rs?.scrollTop ?? -1,
      };
    });

    expect(positions.taScrollTop).toBeGreaterThan(1500);
    expect(Math.abs(positions.taScrollTop - positions.gtScrollTop)).toBeLessThanOrEqual(1);
    expect(Math.abs(positions.taScrollTop - positions.bdScrollTop)).toBeLessThanOrEqual(1);
    expect(Math.abs(positions.taScrollTop - positions.rsScrollTop)).toBeLessThanOrEqual(1);

    // 3. Bidirectional scroll: scroll results column to 4000px and verify sync back
    await results.evaluate((el) => {
      el.scrollTop = 4000;
      el.dispatchEvent(new Event("scroll"));
    });

    await page.waitForTimeout(100);

    const bidiPositions = await page.evaluate(() => {
      const ta = document.querySelector('textarea[data-matrix-layer="textarea"]');
      const rs = document.querySelector('div[data-matrix-layer="results"]');

      return {
        taScrollTop: ta?.scrollTop ?? -1,
        rsScrollTop: rs?.scrollTop ?? -1,
      };
    });

    expect(bidiPositions.rsScrollTop).toBeGreaterThan(3500);
    expect(Math.abs(bidiPositions.rsScrollTop - bidiPositions.taScrollTop)).toBeLessThanOrEqual(1);
  });
});
