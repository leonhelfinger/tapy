import { describe, expect, it } from "vitest";
import { type AppLocale, createTranslator, getTranslations } from "@/lib/i18n";
import { CalculationContext, evaluateSheet } from "@/engine";
import { localizeCalculationError } from "@/lib/calculation-error-i18n";
import type { FailedCalculation } from "@/types/calculation";

const LOCALES: ReadonlyArray<AppLocale> = [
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

function failedValue(expression: string): FailedCalculation {
  const result = evaluateSheet([expression], new CalculationContext())[0]
    .calculationResult;
  expect(result.status).toBe("Error");
  return result as FailedCalculation;
}

describe("Sprint 2 — locale-specific dictionaries and engine errors", () => {
  it("resolves each locale's own dictionary for new i18n keys", () => {
    for (const locale of LOCALES) {
      const dictionary = getTranslations(locale);
      const translator = createTranslator(locale);
      expect(translator("calcErrorDivisionByZero")).toBe(
        dictionary.calcErrorDivisionByZero
      );
      expect(dictionary.calcErrorDivisionByZero.trim().length).toBeGreaterThan(
        0
      );
      expect(dictionary.historyTitle.trim().length).toBeGreaterThan(0);
      expect(dictionary.commandSearchTitle.trim().length).toBeGreaterThan(0);
    }
    // The seven non-DE/EN locales must not silently show German/English.
    for (const locale of ["es", "fr", "it", "pt", "zh", "ja", "id"] as const) {
      expect(getTranslations(locale).calcErrorDivisionByZero).not.toBe(
        getTranslations("de").calcErrorDivisionByZero
      );
      expect(getTranslations(locale).calcErrorDivisionByZero).not.toBe(
        getTranslations("en").calcErrorDivisionByZero
      );
      expect(getTranslations(locale).historyTitle).not.toBe(
        getTranslations("de").historyTitle
      );
    }
  });

  it("returns a stable error code and localizes division by zero in every locale", () => {
    const failed = failedValue("1 / 0");
    expect(failed.errorCode).toBe("division-by-zero");
    expect(failed.errorMessage).toBe("Division durch 0 nicht erlaubt");
    for (const locale of LOCALES) {
      const translated = localizeCalculationError(
        failed,
        getTranslations(locale)
      );
      expect(translated).toBe(getTranslations(locale).calcErrorDivisionByZero);
    }
    expect(localizeCalculationError(failed, getTranslations("es"))).toBe(
      "No se permite dividir entre 0"
    );
  });

  it("interpolates error parameters in the active language", () => {
    const failed = failedValue("unknownThing + 1");
    expect(failed.errorCode).toBe("unknown-variable");
    expect(failed.errorParams?.name).toBe("unknownThing");
    const spanish = localizeCalculationError(failed, getTranslations("es"));
    expect(spanish).toContain("unknownThing");
    expect(spanish).toContain("Variable o referencia de línea desconocida");
    const japanese = localizeCalculationError(failed, getTranslations("ja"));
    expect(japanese).toContain("unknownThing");
    expect(japanese).toContain("不明な変数");
  });

  it("falls back to the engine message when an error has no code", () => {
    expect(
      localizeCalculationError(
        { errorMessage: "Legacy engine error" },
        getTranslations("fr")
      )
    ).toBe("Legacy engine error");
  });
});
