import { describe, expect, it } from "vitest";
import { CalculationContext, isSumAccumulatorLine } from "@/engine/context";
import { evaluateSheet } from "@/engine";
import { computeSheetFloatingTotal } from "@/lib/editor-settings-helpers";

function totalOf(content: string): { sum: number; currencyCode?: string } {
  const context = new CalculationContext();
  const evaluatedLines = evaluateSheet(content.split("\n"), context);
  return computeSheetFloatingTotal(evaluatedLines, context);
}

describe("Fusssumme und die sum-Zeile", () => {
  it("zaehlt die sum-Zeile nicht mit, auch nicht mit Waehrungsangabe", () => {
    const plain = totalOf("Rent = 4500 USD\nCoffee = 1450 USD\nsum");
    expect(plain.sum).toBe(5950);
    expect(plain.currencyCode).toBe("USD");

    // Vor dem Fix verdoppelte sich die Summe hier auf 11.900 USD.
    const withCurrency = totalOf("Rent = 4500 USD\nCoffee = 1450 USD\nsum in EUR");
    expect(withCurrency.sum).toBe(5950);
    expect(withCurrency.currencyCode).toBe("USD");

    const withTotal = totalOf("Rent = 4500 USD\nCoffee = 1450 USD\ntotal in USD");
    expect(withTotal.sum).toBe(5950);
  });

  it("erkennt sum/total nur als fuehrenden Bezeichner", () => {
    expect(isSumAccumulatorLine("sum")).toBe(true);
    expect(isSumAccumulatorLine("sum in EUR")).toBe(true);
    expect(isSumAccumulatorLine("  Total in USD")).toBe(true);
    expect(isSumAccumulatorLine("summary = 5")).toBe(false);
    expect(isSumAccumulatorLine("Rent = 4500 USD")).toBe(false);
    expect(isSumAccumulatorLine("")).toBe(false);
  });
});
