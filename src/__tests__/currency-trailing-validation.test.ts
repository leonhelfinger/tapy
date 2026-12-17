import { beforeEach, describe, expect, it } from "vitest";
import {
  CalculationContext,
  FailedCalculation,
  SuccessfulCalculation,
  evaluateSheet,
} from "@/engine";
import { DEFAULT_FALLBACK_RATES_IN_USD } from "@/types/currency";

describe("Währungscodes ohne ausgelieferten Kurs", () => {
  let context: CalculationContext;

  beforeEach(() => {
    context = new CalculationContext();
    context.setExchangeRates({ ...DEFAULT_FALLBACK_RATES_IN_USD });
  });

  function evaluateSingleLine(line: string) {
    return evaluateSheet([line], context)[0].calculationResult;
  }

  it.each([
    ["1 AAPL", "Unbekannte Währung: AAPL"],
    ["1 AAPL + 2", "Unbekannte Währung: AAPL"],
    ["3 TIPP", "Unbekannte Währung: TIPP"],
    ["TIPP 3", "Unbekannte Währung: TIPP"],
    ["5 TWD", "Kein Kurs für TWD"],
    ["TWD 5", "Kein Kurs für TWD"],
    ["1 SAR", "Kein Kurs für SAR"],
  ])("'%s' scheitert mit '%s'", (line, expectedMessage) => {
    const result = evaluateSingleLine(line) as FailedCalculation;

    expect(result.status).toBe("Error");
    expect(result.errorMessage).toBe(expectedMessage);
    expect(result).not.toHaveProperty("computedValue");
  });

  it("prüft auch die nachgestellte Währung in einer Summe", () => {
    const sheet = evaluateSheet(["1 AAPL + 2"], context);
    const result = sheet[0].calculationResult as FailedCalculation;
    expect(result.errorMessage).toBe("Unbekannte Währung: AAPL");
  });

  it("lässt die ausgelieferten Währungen unberührt", () => {
    const sheet = evaluateSheet(
      ["10 USD to EUR", "10 usd to eur", "1.5 BTC in EUR", "$10"],
      context
    );

    expect(sheet.map((line) => line.calculationResult.status)).toEqual([
      "Success",
      "Success",
      "Success",
      "Success",
    ]);

    const usdToEur = sheet[0].calculationResult as SuccessfulCalculation;
    expect(usdToEur.computedValue).toBeCloseTo(9.259, 2);
    expect(usdToEur.currencyCode).toBe("EUR");

    const dollars = sheet[3].calculationResult as SuccessfulCalculation;
    expect(dollars.computedValue).toBeCloseTo(10, 5);
    expect(dollars.currencyCode).toBe("USD");
  });
});
