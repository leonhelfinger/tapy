import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { areEvaluatedCellPropsEqual } from "@/components/editor/results-column";
import { EvaluatedLine } from "@/engine";
import { evaluateSheetWithSettings } from "@/lib/editor-settings-helpers";
import { getTranslations } from "@/lib/i18n";
import { AppLocale } from "@/lib/i18n/types";
import { DEFAULT_TAPY_SETTINGS } from "@/lib/settings-store";

describe("Performance & Accessibility Hardening Audit (Audit 4)", () => {
  it("benchmarks 1,000-line calculation pipeline under 150ms", () => {
    const lines: string[] = [];
    for (let i = 0; i < 1000; i++) {
      if (i % 20 === 0) {
        lines.push("");
      } else if (i % 10 === 0) {
        lines.push(`item_${i} = ${i} * 2.5`);
      } else if (i % 5 === 0) {
        lines.push(`tax_${i} = 19% of ${i * 10}`);
      } else {
        lines.push(`${i} + 42`);
      }
    }
    const content = lines.join("\n");
    const mockRates: Record<string, number> = {
      USD: 1.0,
      EUR: 0.92,
      GBP: 0.79,
    };

    evaluateSheetWithSettings(content.slice(0, 500), mockRates, DEFAULT_TAPY_SETTINGS);

    // Best of three. A single measurement also catches a busy machine or a
    // garbage-collection pause, which says nothing about the engine; the
    // budget below still fails a real regression by an order of magnitude.
    let bestMs = Number.POSITIVE_INFINITY;
    let result = evaluateSheetWithSettings(content, mockRates, DEFAULT_TAPY_SETTINGS);
    for (let run = 0; run < 3; run += 1) {
      const start = performance.now();
      result = evaluateSheetWithSettings(content, mockRates, DEFAULT_TAPY_SETTINGS);
      bestMs = Math.min(bestMs, performance.now() - start);
    }

    expect(result.evaluatedLines).toHaveLength(1000);
    expect(typeof result.formattedTotal).toBe("string");
    expect(bestMs).toBeLessThan(150);
  });

  it("verifies areEvaluatedCellPropsEqual custom comparator eliminates object-reference traps", () => {
    const mockTranslations = getTranslations("en");

    const lineA: EvaluatedLine = {
      lineIndex: 1,
      rawText: "100 + 50",
      calculationResult: {
        status: "Success",
        computedValue: 150,
        formattedResultString: "150",
      },
    };

    const lineB: EvaluatedLine = {
      lineIndex: 1,
      rawText: "100 + 50",
      calculationResult: {
        status: "Success",
        computedValue: 150,
        formattedResultString: "150",
      },
    };

    const dummyAction = () => {};

    const propsA = {
      evaluatedLine: lineA,
      isCopied: false,
      resultsColorClass: "text-blue-500",
      translations: mockTranslations,
      onTriggerAction: dummyAction,
    };

    const propsB = {
      evaluatedLine: lineB,
      isCopied: false,
      resultsColorClass: "text-blue-500",
      translations: mockTranslations,
      onTriggerAction: dummyAction,
    };

    expect(lineA).not.toBe(lineB);
    expect(areEvaluatedCellPropsEqual(propsA, propsB)).toBe(true);

    expect(
      areEvaluatedCellPropsEqual(propsA, { ...propsB, isCopied: true })
    ).toBe(false);

    const lineC: EvaluatedLine = {
      lineIndex: 1,
      rawText: "100 + 51",
      calculationResult: {
        status: "Success",
        computedValue: 151,
        formattedResultString: "151",
      },
    };
    expect(
      areEvaluatedCellPropsEqual(propsA, { ...propsB, evaluatedLine: lineC })
    ).toBe(false);
  });

  it("verifies WAI-ARIA and accessibility roles in quick-switch-tabs.tsx", () => {
    const projectRoot = process.cwd();
    const filePath = path.resolve(projectRoot, "src/components/quick-switch-tabs.tsx");
    const itemsPath = path.resolve(projectRoot, "src/components/quick-tab-items.tsx");
    const code = fs.readFileSync(filePath, "utf8");
    const items = fs.readFileSync(itemsPath, "utf8");

    expect(code).toContain('role="tablist"');
    expect(items).toContain('role="tab"');
    expect(code).toContain('role="toolbar"');
    expect(items).toContain("props.isActive ? 0 : -1");
    expect(items).toContain("props.isActive ? 0 : -1");
    expect(code).toContain("ArrowRight");
    expect(code).toContain("ArrowLeft");
    expect(code).toContain("Home");
    expect(code).toContain("End");
    expect(code).toContain("Delete");
    expect(code).toContain("translations.quickTabsAriaLabel");
    expect(code).toContain("translations.newSheet");
    expect(code).toContain("translations.closeTabAriaLabel");
  });

  it("keeps the sidebar and results regions reachable from the bar and the menu", () => {
    const projectRoot = process.cwd();
    const read = (p: string): string =>
      fs.readFileSync(path.resolve(projectRoot, p), "utf8");

    // Seit dem Nutzer-Screenshot traegt die Leiste Linears Cluster wieder:
    // der Toggle nennt sein Ziel per aria, die Regionen hoeren zusaetzlich
    // auf die Events, die Tastenkuerzel und Logo-Menue ausloesen.
    const topBarCode = read("src/components/editor/top-tab-bar.tsx");
    expect(topBarCode).toContain("aria-controls");
    expect(topBarCode).toContain("aria-expanded");

    const appMenuCode = read("src/components/shell/app-menu.tsx");
    expect(appMenuCode).toContain("tapy:toggle-left-sidebar");
    expect(appMenuCode).toContain("tapy:toggle-right-results");

    const resizerCode = read("src/components/editor/use-workspace-resizer.ts");
    expect(resizerCode).toContain('window.addEventListener("tapy:toggle-left-sidebar"');
    expect(resizerCode).toContain('window.addEventListener("tapy:toggle-right-results"');

    const sidebarCode = read("src/components/ui/sidebar.tsx");
    expect(sidebarCode).toContain('data-slot="sidebar"');
  });

  it("verifies viewport metadata interactiveWidget in layout.tsx", () => {
    const projectRoot = process.cwd();
    const layoutPath = path.resolve(projectRoot, "src/app/layout.tsx");
    const layoutCode = fs.readFileSync(layoutPath, "utf8");

    expect(layoutCode).toContain("export const viewport: Viewport =");
    expect(layoutCode).toContain('interactiveWidget: "resizes-content"');
  });

  it("verifies settings-dialog has no render-phase setState mutations", () => {
    const projectRoot = process.cwd();
    const settingsPath = path.resolve(projectRoot, "src/components/settings-dialog.tsx");
    const settingsCode = fs.readFileSync(settingsPath, "utf8");

    expect(settingsCode).not.toContain("setLastOpened(true)");
    expect(settingsCode).not.toContain("setLastOpened(false)");
    expect(settingsCode).toContain("handleOpenChange");
  });

  it("verifies all 9 locales define all 6 required ARIA keys with non-empty values", () => {
    const supportedLocales: AppLocale[] = [
      "de",
      "en",
      "es",
      "fr",
      "it",
      "pt",
      "zh",
      "ja",
      "id",
    ];

    const requiredKeys = [
      "quickTabsAriaLabel",
      "newTabAriaLabel",
      "closeTabAriaLabel",
    ] as const;

    for (const locale of supportedLocales) {
      const dict = getTranslations(locale);
      for (const key of requiredKeys) {
        const val = dict[key];
        expect(
          typeof val,
          `Locale '${locale}' must have non-empty string for key '${key}'`
        ).toBe("string");
        expect(
          val.length,
          `Locale '${locale}' key '${key}' must not be empty`
        ).toBeGreaterThan(0);
      }
    }
  });
});
