import { describe, expect, it } from "vitest";
import {
  CalculationContext,
  SuccessfulCalculation,
  evaluateSheet,
  formatCalculatedValue,
} from "@/engine";
import { DEFAULT_ENGINE_FORMATTING_OPTIONS } from "@/types/formatting";
import type { NumberFormatLocale } from "@/types/formatting";

function contextFor(locale: NumberFormatLocale): CalculationContext {
  const context = new CalculationContext();
  context.setFormattingOptions({
    ...DEFAULT_ENGINE_FORMATTING_OPTIONS,
    numberFormatLocale: locale,
  });
  return context;
}

function valueOf(
  lines: string[],
  locale: NumberFormatLocale = "de-DE"
): number {
  const result = evaluateSheet(lines, contextFor(locale))[0]
    .calculationResult as SuccessfulCalculation;
  expect(result.status).toBe("Success");
  return result.computedValue;
}

function formattedOf(
  lines: string[],
  locale: NumberFormatLocale = "de-DE"
): string {
  const result = evaluateSheet(lines, contextFor(locale))[0]
    .calculationResult as SuccessfulCalculation;
  expect(result.status).toBe("Success");
  return result.formattedResultString;
}

describe("Sprint 1 — locale-aware number grammar", () => {
  it("reads en-US comma groups and dot decimals", () => {
    expect(valueOf(["1,000 + 1"], "en-US")).toBe(1001);
    expect(valueOf(["1,000,000 + 1"], "en-US")).toBe(1_000_001);
    expect(valueOf(["1,234.56 + 0"], "en-US")).toBeCloseTo(1234.56, 10);
    expect(valueOf(["1.100 + 1"], "en-US")).toBeCloseTo(2.1, 10);
    expect(formattedOf(["1,000 + 1"], "en-US")).toBe("1,001");
  });

  it("reads de-DE dot groups and comma decimals", () => {
    expect(valueOf(["1.000 + 1"], "de-DE")).toBe(1001);
    expect(valueOf(["1.234,56 + 0"], "de-DE")).toBeCloseTo(1234.56, 10);
    expect(valueOf(["1,5 + 1"], "de-DE")).toBeCloseTo(2.5, 10);
    expect(valueOf(["1.5 + 1"], "de-DE")).toBeCloseTo(2.5, 10);
    expect(valueOf(["581.446 + 0"], "de-DE")).toBe(581_446);
    expect(formattedOf(["1.000 + 1"], "de-DE")).toBe("1.001");
  });

  it("reads de-CH apostrophe groups and dot decimals", () => {
    expect(valueOf(["1'000 + 1"], "de-CH")).toBe(1001);
    expect(valueOf(["1’000 + 1"], "de-CH")).toBe(1001);
    expect(valueOf(["1'234.56 + 0"], "de-CH")).toBeCloseTo(1234.56, 10);
    expect(valueOf(["1.5 + 1"], "de-CH")).toBeCloseTo(2.5, 10);
    expect(formattedOf(["1'000 + 1"], "de-CH")).toBe("1'001");
  });

  it.each<NumberFormatLocale>(["en-US", "de-DE", "de-CH"])(
    "round-trips formatted numbers in %s",
    (locale) => {
      const formatted = formatCalculatedValue(1234.56, undefined, {
        ...DEFAULT_ENGINE_FORMATTING_OPTIONS,
        numberFormatLocale: locale,
      });
      expect(valueOf([`${formatted} + 0`], locale)).toBeCloseTo(1234.56, 2);
    }
  );
});

describe("Sprint 1 — whitespace before percent", () => {
  it("keeps the percent sign when whitespace precedes it", () => {
    expect(valueOf(["10 % of 50"])).toBe(5);
    expect(valueOf(["20 % of 150"])).toBe(30);
    expect(valueOf(["50 * 10 %"])).toBe(5);
    expect(valueOf(["50 / 10 %"])).toBe(500);
    expect(valueOf(["100 + 10 % + 10 %"])).toBe(121);
    expect(valueOf(["100 + 20 %"])).toBe(120);
    expect(valueOf(["10 %"])).toBeCloseTo(0.1, 10);
  });
});

describe("Sprint 1 — conversion precedence", () => {
  it("applies trailing addition and percentage after conversion", () => {
    expect(formattedOf(["100 EUR in USD + 100 USD"])).toBe("208 USD");
    expect(valueOf(["100 EUR in USD + 100 USD"])).toBeCloseTo(208, 8);
    expect(formattedOf(["100 EUR in USD + 10%"])).toBe("118,8 USD");
    expect(valueOf(["100 EUR in USD + 10%"])).toBeCloseTo(118.8, 8);
    expect(valueOf(["100 EUR in USD * 2"])).toBeCloseTo(216, 8);
  });

  it("keeps percentage-before-conversion semantics", () => {
    expect(valueOf(["1200 EUR + 19% in USD"])).toBeCloseTo(1542.24, 6);
    expect(valueOf(["100 EUR + 10% in USD"])).toBeCloseTo(118.8, 8);
    expect(valueOf(["100 USD in EUR + 100 EUR"])).toBeCloseTo(
      192.5925925926,
      6
    );
  });
});
