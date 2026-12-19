import { describe, expect, it } from "vitest";
import {
  CalculationContext,
  SuccessfulCalculation,
  evaluateSheet,
  formatCalculatedValue,
} from "@/engine";
import { computeSheetFloatingTotal } from "@/lib/editor-settings-helpers";
import type { FailedCalculation } from "@/types/calculation";
import type { CalculationFormattingOptions } from "@/types/formatting";
import { DEFAULT_ENGINE_FORMATTING_OPTIONS } from "@/types/formatting";

function computed(lines: string[], context = new CalculationContext()): number {
  const result = evaluateSheet(lines, context)[lines.length - 1]
    .calculationResult as SuccessfulCalculation;
  expect(result.status).toBe("Success");
  return result.computedValue;
}

const noCompact: CalculationFormattingOptions = {
  ...DEFAULT_ENGINE_FORMATTING_OPTIONS,
  decimalPlaces: 2,
  notationForLargeNumbers: false,
  numberFormatLocale: "en-US",
};

describe("Sprint 2 — engine polish (QA-17/18/19/32/33)", () => {
  it("never formats a large finite number as infinity", () => {
    const max = formatCalculatedValue(Number.MAX_VALUE, undefined, noCompact);
    expect(max).not.toContain("∞");
    expect(max).not.toBe("Error");
    expect(max).toMatch(/^179,769,/);
    // Decimal rounding must not overflow while scaling either.
    expect(
      formatCalculatedValue(1.7976931348623157e308, undefined, noCompact)
    ).not.toContain("∞");
    expect(formatCalculatedValue(1.5e307, undefined, noCompact)).not.toContain(
      "∞"
    );
  });

  it("makes exponentiation right-associative and stronger than unary minus", () => {
    expect(computed(["-2^2"])).toBe(-4);
    expect(computed(["2^3^2"])).toBe(512);
    expect(computed(["2^-2"])).toBe(0.25);
    expect(computed(["(-2)^2"])).toBe(4);
    expect(computed(["-2*3"])).toBe(-6);
    expect(computed(["2*3^2"])).toBe(18);
  });

  it("treats SUM/TOTAL as accumulator references, not currency codes, without double counting", () => {
    const context = new CalculationContext();
    const evaluated = evaluateSheet(
      ["Rent = 4500 USD", "Coffee = 1450 USD", "sum", "sum", "total in EUR"],
      context
    );
    expect(evaluated.map((line) => line.calculationResult.status)).toEqual([
      "Success",
      "Success",
      "Success",
      "Success",
      "Success",
    ]);
    const values = evaluated.map(
      (line) => (line.calculationResult as SuccessfulCalculation).computedValue
    );
    expect(values.slice(0, 4)).toEqual([4500, 1450, 5950, 5950]);
    expect(values[4]).toBeCloseTo(5950 / 1.08, 6);
    expect(
      (evaluated[4].calculationResult as SuccessfulCalculation).currencyCode
    ).toBe("EUR");
    const total = computeSheetFloatingTotal(evaluated, context);
    expect(total.sum).toBe(5950);
    expect(total.currencyCode).toBe("USD");
  });

  it("still allows assigning a variable named total", () => {
    const context = new CalculationContext();
    const evaluated = evaluateSheet(["total = 250", "total + 50"], context);
    expect(
      (evaluated[0].calculationResult as SuccessfulCalculation).computedValue
    ).toBe(250);
    expect(
      (evaluated[1].calculationResult as SuccessfulCalculation).computedValue
    ).toBe(300);
  });

  it("does not parse x != 10 as an assignment and reports the unexpected token", () => {
    const context = new CalculationContext();
    const result = evaluateSheet(["x = 1", "x != 10"], context)[1]
      .calculationResult as FailedCalculation;
    expect(result.status).toBe("Error");
    expect(result.errorCode).toBe("unexpected-token");
    expect(result.errorParams?.token).toBe("!=");
    expect(context.getVariable("x")).toBe(1);
    expect(context.getVariable("x !")).toBeUndefined();
  });
});
