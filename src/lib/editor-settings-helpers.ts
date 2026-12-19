import type * as React from "react";
import {
  CalculationContext,
  EvaluatedLine,
  evaluateExpressionLine,
  evaluateSheet,
  formatCalculatedValue,
} from "@/engine";
import { isSumAccumulatorLine } from "@/engine/context";
import {
  FontSizeSetting,
  LineSpacingSetting,
  SortSheetsSetting,
  TapySettings,
} from "@/lib/settings-store";
import { CalculationFormattingOptions } from "@/types/formatting";
import { SheetDocument } from "@/types/sheets";

/**
 * Erkennt binäre Operatoren direkt nach einer Ziffer oder Prozentangabe ohne Leerzeichen.
 * Positiv-Beispiele: "120+80" -> "120 + 80", "50*2" -> "50 * 2"
 * Negativ-Beispiele: "-5" (unäres Minus am Zeilenanfang bleibt unverändert)
 */
const COMPACT_BINARY_OPERATOR_PATTERN = /(\d%?)([+*/×÷])(?=\S)/g;

export const EDITOR_MONOSPACE_FONT_STACK =
  "var(--font-geist-mono, 'Menlo'), 'Menlo', 'Monaco', 'Courier New', monospace";

export const EDITOR_FONT_SIZE_PX: Readonly<Record<FontSizeSetting, string>> = {
  12: "12px",
  14: "14px",
  16: "16px",
};

export const EDITOR_LINE_HEIGHT_PX: Readonly<
  Record<LineSpacingSetting, string>
> = {
  compact: "24px",
  regular: "28px",
  large: "36px",
};

export const EDITOR_PADDING_TOP_PX = 16;
export const EDITOR_PADDING_BOTTOM_PX = 96;
export const EDITOR_PADDING_X_PX = 16;

export interface EditorMatrixDataAttributes {
  readonly "data-editor-font": "mono";
  readonly "data-editor-size": "12" | "14" | "16";
  readonly "data-editor-spacing": LineSpacingSetting;
}

export function extractFormattingOptions(
  settings: TapySettings
): CalculationFormattingOptions {
  return {
    decimalPlaces: settings.decimalPlaces,
    thousandsSeparator: settings.thousandsSeparator,
    notationForLargeNumbers: settings.notationForLargeNumbers,
    useCurrencySymbols: settings.useCurrencySymbols,
    showTrailingZeros: settings.showTrailingZeros,
    numberFormatLocale: settings.numberFormatLocale,
  };
}

/**
 * Erzeugt die deklarativen SSOT-Datenattribute für den gemeinsamen Editor-Parent-Container
 * (korrespondiert 1:1 mit den Selektoren in `src/app/editor-matrix.css`).
 */
export function getEditorMatrixAttributes(
  settings: Pick<TapySettings, "fontSize" | "lineSpacing">
): EditorMatrixDataAttributes {
  const sizeAttr: "12" | "14" | "16" =
    settings.fontSize === 12 ? "12" : settings.fontSize === 16 ? "16" : "14";
  return {
    "data-editor-font": "mono",
    "data-editor-size": sizeAttr,
    "data-editor-spacing": settings.lineSpacing,
  };
}

/**
 * Berechnet die aufgelösten CSS-Custom-Properties der Typografie-Matrix (SSOT).
 */
export function getEditorTypographyStyle(
  settings: Pick<TapySettings, "fontSize" | "lineSpacing">
): React.CSSProperties {
  return {
    "--editor-font-family": EDITOR_MONOSPACE_FONT_STACK,
    "--editor-font-size": EDITOR_FONT_SIZE_PX[settings.fontSize] ?? "14px",
    "--editor-line-height":
      EDITOR_LINE_HEIGHT_PX[settings.lineSpacing] ?? "28px",
    "--editor-padding-top": `${EDITOR_PADDING_TOP_PX}px`,
    "--editor-padding-bottom": `${EDITOR_PADDING_BOTTOM_PX}px`,
    "--editor-padding-x": `${EDITOR_PADDING_X_PX}px`,
    "--editor-padding-y": `${EDITOR_PADDING_TOP_PX}px`,
  } as React.CSSProperties;
}

export function applySmartTypingTransforms(
  rawNextText: string,
  previousText: string,
  settings: TapySettings
): string {
  if (rawNextText.length < previousText.length) return rawNextText;
  let transformed = rawNextText;
  if (settings.replaceMultiplicationWithTimes) {
    transformed = transformed.replaceAll("*", "×");
  }
  if (settings.padOperators) {
    transformed = transformed.replace(
      COMPACT_BINARY_OPERATOR_PATTERN,
      "$1 $2 "
    );
  }
  return transformed;
}

function seedSettingsEnvironment(
  calculationContext: CalculationContext,
  settings: TapySettings
): void {
  for (const globalVar of settings.globalVariables) {
    if (globalVar.name.trim() && globalVar.value.trim()) {
      evaluateExpressionLine(
        `${globalVar.name} = ${globalVar.value}`,
        calculationContext,
        0
      );
    }
  }
}

export function computeSheetFloatingTotal(
  evaluatedLines: ReadonlyArray<EvaluatedLine>,
  context: CalculationContext
): {
  readonly sum: number;
  readonly currencyCode: string | undefined;
} {
  let sum = 0;
  let leadCurrency: string | undefined;

  for (const line of evaluatedLines) {
    if (isSumAccumulatorLine(line.rawText)) continue;
    const res = line.calculationResult;
    if (res.status !== "Success") continue;

    if (!leadCurrency && res.currencyCode) {
      leadCurrency = res.currencyCode;
    }

    let val = res.computedValue;
    if (leadCurrency && res.currencyCode && res.currencyCode !== leadCurrency) {
      try {
        val = context.convertCurrency(
          res.computedValue,
          res.currencyCode,
          leadCurrency
        );
      } catch {
        val = res.computedValue;
      }
    }
    sum += val;
  }
  return { sum, currencyCode: leadCurrency };
}

export function evaluateSheetWithSettings(
  content: string,
  ratesInUsd: Record<string, number>,
  settings: TapySettings
): {
  readonly evaluatedLines: EvaluatedLine[];
  readonly formattedTotal: string;
} {
  const calculationContext = new CalculationContext();
  const formatting = extractFormattingOptions(settings);
  calculationContext.setExchangeRates(ratesInUsd);
  calculationContext.setFormattingOptions(formatting);
  seedSettingsEnvironment(calculationContext, settings);

  const lines = content.split("\n");
  const evaluatedLines = evaluateSheet(lines, calculationContext);
  const { sum, currencyCode } = computeSheetFloatingTotal(
    evaluatedLines,
    calculationContext
  );
  const formattedTotal = formatCalculatedValue(sum, currencyCode, formatting);
  return { evaluatedLines, formattedTotal };
}

export function sortSheetsByPreference(
  sheets: ReadonlyArray<SheetDocument>,
  sortBy: SortSheetsSetting,
  locale: string = "de"
): SheetDocument[] {
  const copy = [...sheets];
  if (sortBy === "updated") {
    return copy.sort((left, right) => right.updatedAt - left.updatedAt);
  }
  if (sortBy === "title") {
    return copy.sort((left, right) =>
      left.title.localeCompare(right.title, locale)
    );
  }
  return copy;
}
