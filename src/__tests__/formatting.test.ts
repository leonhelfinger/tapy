import { describe, expect, it } from "vitest";
import {
  SYNTAX_COLOR_TEXT_CLASS,
  segmentLineForHighlighting,
} from "@/components/editor";
import {
  CalculationContext,
  evaluateSheet,
  formatCalculatedValue,
} from "@/engine";
import { purgeExpiredTrashedSheets } from "@/hooks/use-sheets";
import { evaluateSheetWithSettings } from "@/lib/editor-settings-helpers";
import {
  SETTINGS_PATH_TO_KEY,
  SUPPORTED_LOCALE_OPTIONS,
  SettingsTranslationPath,
  SyntaxCategoryPath,
  SyntaxDescriptionPath,
  createTranslator,
  detectBrowserLocale,
  getTranslations,
} from "@/lib/i18n";
import {
  DEFAULT_SYNTAX_COLORS,
  DEFAULT_TAPY_SETTINGS,
} from "@/lib/settings-store";
import { formatRelativeTimestamp } from "@/lib/sheet-utils";
import { DEFAULT_FALLBACK_RATES_IN_USD } from "@/types/currency";
import { SheetDocument } from "@/types/sheets";

const BUDGET_SHEET_FIXTURE = `# Haushalts- & Budgetplan (Tapy)

Warmmiete: 850 + Nebenkosten: 170
Lebensmittel & Drogerie = 420
Strom & Internet: 65 + 45

monatliche_fixkosten = line3 + line4 + line5

// Einnahmen & Währungen
brutto_einkommen = 3800 EUR
abzuege = 30%
netto_gehalt = brutto_einkommen - abzuege

// Krypto & Auslandsinvestments
krypto_sparplan = 0.01 BTC in EUR
us_dividenden = $250 in EUR
sparquote = 20% of netto_gehalt

frei_verfuegbar = netto_gehalt - monatliche_fixkosten - sparquote - krypto_sparplan + us_dividenden

total`;

describe("Live Formatting, Syntax Highlighting & i18n Integration", () => {
  it("formatiert Währungen mit vorangestellten Symbolen und Endnullen ($ 1,50)", () => {
    const formatted = formatCalculatedValue(1.5, "USD", {
      decimalPlaces: 2,
      thousandsSeparator: true,
      notationForLargeNumbers: false,
      useCurrencySymbols: true,
      showTrailingZeros: true,
      numberFormatLocale: "de-DE",
    });
    expect(formatted).toBe("$ 1,50");
  });

  it("formatiert große Zahlen kompakt (100k, 1,25M)", () => {
    const hundredK = formatCalculatedValue(100_000, undefined, {
      decimalPlaces: 2,
      thousandsSeparator: true,
      notationForLargeNumbers: true,
      useCurrencySymbols: false,
      showTrailingZeros: false,
      numberFormatLocale: "de-DE",
    });
    expect(hundredK).toBe("100k");

    const million = formatCalculatedValue(1_250_000, "EUR", {
      decimalPlaces: 2,
      thousandsSeparator: true,
      notationForLargeNumbers: true,
      useCurrencySymbols: true,
      showTrailingZeros: false,
      numberFormatLocale: "de-DE",
    });
    expect(million).toBe("€ 1,25M");
  });

  it("überträgt Dezimalstellen und US-Format live über den CalculationContext", () => {
    const context = new CalculationContext();
    context.setFormattingOptions({
      decimalPlaces: 3,
      thousandsSeparator: true,
      notationForLargeNumbers: false,
      useCurrencySymbols: true,
      showTrailingZeros: true,
      numberFormatLocale: "en-US",
    });
    const results = evaluateSheet(["1000 / 8 USD"], context);
    expect(results[0].calculationResult.status).toBe("Success");
    if (results[0].calculationResult.status === "Success") {
      expect(results[0].calculationResult.formattedResultString).toBe(
        "$ 125.000"
      );
    }
  });

  it("hebt Variablen, Zahlen, Operatoren, Einheiten und Kommentare korrekt hervor", () => {
    const segments = segmentLineForHighlighting(
      "start_budget = 3.600 x exchange_rate"
    );
    const nonPlain = segments.filter((seg) => seg.category !== "plain");
    expect(nonPlain).toEqual([
      { text: "start_budget", category: "variables" },
      { text: "=", category: "operators" },
      { text: "3.600", category: "numbers" },
      { text: "x", category: "operators" },
      { text: "exchange_rate", category: "variables" },
    ]);

    const unitSegments = segmentLineForHighlighting(
      "gehalt = 6.000.000 EUR + 50 km"
    ).filter((seg) => seg.category !== "plain");
    expect(unitSegments).toEqual([
      { text: "gehalt", category: "variables" },
      { text: "=", category: "operators" },
      { text: "6.000.000", category: "numbers" },
      { text: "EUR", category: "units" },
      { text: "+", category: "operators" },
      { text: "50", category: "numbers" },
      { text: "km", category: "units" },
    ]);

    const commentSegments = segmentLineForHighlighting("// Monatsbudget");
    expect(commentSegments).toEqual([
      { text: "// Monatsbudget", category: "comments", isItalic: true },
    ]);
  });

  it("unterstützt alle 9 Sprachen (de, en, es, fr, it, pt, zh, ja, id) lückenlos mit Fallback auf Englisch", () => {
    expect(SUPPORTED_LOCALE_OPTIONS.map((o) => o.value)).toEqual([
      "de",
      "en",
      "es",
      "fr",
      "it",
      "pt",
      "zh",
      "ja",
      "id",
    ]);
    expect(detectBrowserLocale()).toBe("de");
    expect(detectBrowserLocale("de-DE")).toBe("de");
    expect(detectBrowserLocale("en-US")).toBe("en");
    expect(detectBrowserLocale("es-ES")).toBe("es");
    expect(detectBrowserLocale("fr-FR")).toBe("fr");
    expect(detectBrowserLocale("zh-CN")).toBe("zh");
    expect(detectBrowserLocale("xx-YY")).toBe("en");

    const allSettingsPaths = Object.keys(
      SETTINGS_PATH_TO_KEY
    ) as SettingsTranslationPath[];
    const syntaxCategoryPaths: ReadonlyArray<SyntaxCategoryPath> = [
      "syntax.categories.basicMath",
      "syntax.categories.powers",
      "syntax.categories.percentages",
      "syntax.categories.markupDiscount",
      "syntax.categories.fiat",
      "syntax.categories.crypto",
      "syntax.categories.mixedCurrencies",
      "syntax.categories.variables",
      "syntax.categories.labels",
      "syntax.categories.lineReferences",
      "syntax.categories.prevLine",
      "syntax.categories.total",
      "syntax.categories.notes",
    ];
    const syntaxDescriptionPaths: ReadonlyArray<SyntaxDescriptionPath> = [
      "syntax.descriptions.liveRateUsd",
      "syntax.descriptions.liveRateEur",
      "syntax.descriptions.sumInUsd",
      "syntax.descriptions.lineSum",
      "syntax.descriptions.lastResultTimesTwo",
      "syntax.descriptions.totalSum",
      "syntax.descriptions.ignored",
    ];

    for (const option of SUPPORTED_LOCALE_OPTIONS) {
      const dict = getTranslations(option.value);
      const t = createTranslator(option.value);
      expect(dict.newSheet.length).toBeGreaterThan(0);
      expect(dict.trashFolderTitle.length).toBeGreaterThan(0);
      expect(dict.floatingTotalTitle.length).toBeGreaterThan(0);
      expect(dict.retention30Days.length).toBeGreaterThan(0);
      for (const path of allSettingsPaths) {
        expect(t(path).trim().length).toBeGreaterThan(0);
      }
      for (const path of syntaxCategoryPaths) {
        expect(t(path).trim().length).toBeGreaterThan(0);
      }
      for (const path of syntaxDescriptionPaths) {
        expect(t(path).trim().length).toBeGreaterThan(0);
      }
    }

    const tDe = createTranslator("de");
    expect(tDe("syntax.categories.basicMath")).toBe("Grundrechenarten");
    expect(tDe("syntax.categories.markupDiscount")).toBe("Aufschlag & Rabatt");
    expect(tDe("syntax.descriptions.liveRateUsd")).toBe("Live-Kurs in USD");

    const tEn = createTranslator("en");
    expect(tEn("syntax.categories.basicMath")).toBe("Basic Math");
    expect(tEn("syntax.categories.markupDiscount")).toBe("Markup & Discount");
    expect(tEn("syntax.descriptions.liveRateUsd")).toBe("Live rate in USD");

    const tZh = createTranslator("zh");
    expect(tZh("syntax.categories.basicMath")).toBe("基础运算");
    expect(tZh("syntax.categories.markupDiscount")).toBe("加成与折扣");
    expect(tZh("syntax.descriptions.liveRateUsd")).toBe("USD 实时汇率");
  });

  it("formatiert relative Zeitstempel dynamisch über Intl.RelativeTimeFormat (vor 51 Min. / 51m ago)", () => {
    const referenceNow = 1_700_000_000_000;
    const fiftyOneMinutesAgo = referenceNow - 51 * 60_000;
    const fiveHoursAgo = referenceNow - 5 * 3_600_000;
    const yesterday = referenceNow - 24 * 3_600_000;

    expect(
      formatRelativeTimestamp(fiftyOneMinutesAgo, "de", referenceNow)
    ).toBe("vor 51 Min.");
    expect(formatRelativeTimestamp(fiveHoursAgo, "de", referenceNow)).toBe(
      "vor 5 Std."
    );
    expect(formatRelativeTimestamp(yesterday, "de", referenceNow)).toBe(
      "Gestern"
    );

    expect(
      formatRelativeTimestamp(fiftyOneMinutesAgo, "en", referenceNow)
    ).toBe("51m ago");
    expect(formatRelativeTimestamp(fiveHoursAgo, "en", referenceNow)).toBe(
      "5h ago"
    );
    expect(formatRelativeTimestamp(yesterday, "en", referenceNow)).toBe(
      "Yesterday"
    );
  });

  it("berechnet das Floating Total inklusive Währung und bereinigt abgelaufene Papierkorb-Sheets", () => {
    const { formattedTotal } = evaluateSheetWithSettings(
      BUDGET_SHEET_FIXTURE,
      DEFAULT_FALLBACK_RATES_IN_USD,
      DEFAULT_TAPY_SETTINGS
    );
    expect(formattedTotal).toBe("11.133,26 EUR");

    const nowMs = 1_700_000_000_000;
    const dayMs = 24 * 60 * 60 * 1000;
    const sampleSheets: ReadonlyArray<SheetDocument> = [
      { id: "active-1", title: "Active", content: "", updatedAt: nowMs },
      {
        id: "trash-recent",
        title: "Recent Trash",
        content: "",
        updatedAt: nowMs,
        deletedAt: nowMs - 5 * dayMs,
      },
      {
        id: "trash-expired",
        title: "Old Trash",
        content: "",
        updatedAt: nowMs,
        deletedAt: nowMs - 35 * dayMs,
      },
    ];

    const after30Days = purgeExpiredTrashedSheets(sampleSheets, "30d", nowMs);
    expect(after30Days.map((s) => s.id)).toEqual(["active-1", "trash-recent"]);

    const afterNever = purgeExpiredTrashedSheets(sampleSheets, "never", nowMs);
    expect(afterNever.length).toBe(3);
  });

  it("stellt Standard-Text als echtes Schwarz/Foreground dar und unterstützt konfigurierbare Ergebnisse für die rechte Sidebar", () => {
    expect(SYNTAX_COLOR_TEXT_CLASS.standard).toBe("text-foreground");
    expect(SYNTAX_COLOR_TEXT_CLASS.muted).toBe("text-muted-foreground");
    expect(DEFAULT_SYNTAX_COLORS.results).toBe("standard");

    // Linear-Palette als Default: Text in Foreground, Operatoren und Einheiten gedämpft.
    expect(DEFAULT_SYNTAX_COLORS.numbers).toBe("standard");
    expect(DEFAULT_SYNTAX_COLORS.variables).toBe("standard");
    expect(DEFAULT_SYNTAX_COLORS.operators).toBe("muted");
    expect(DEFAULT_SYNTAX_COLORS.units).toBe("muted");
    expect(DEFAULT_SYNTAX_COLORS.comments).toBe("muted");

    const tDe = createTranslator("de");
    const tEn = createTranslator("en");
    expect(tDe("settings.styling.syntaxResults")).toBe("Ergebnisse");
    expect(tEn("settings.styling.syntaxResults")).toBe("Results");
  });
});
