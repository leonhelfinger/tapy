import { describe, expect, it } from "vitest";
import { evaluateSheetWithSettings } from "@/lib/editor-settings-helpers";
import { DEFAULT_TAPY_SETTINGS } from "@/lib/settings-store";
import type { SuccessfulCalculation } from "@/engine";

const ratesInUsd = { USD: 1, EUR: 1.08 };

describe("stock tickers in the settings environment", () => {
  it("does not turn AAPL into a made-up price", () => {
    const { evaluatedLines, formattedTotal } = evaluateSheetWithSettings(
      "AAPL",
      ratesInUsd,
      DEFAULT_TAPY_SETTINGS
    );

    const result = evaluatedLines[0].calculationResult;
    expect(result.status).toBe("Error");
    expect(result).not.toHaveProperty("computedValue");
    if (result.status === "Error") {
      expect(result.errorMessage).toContain("Unbekannte Währung");
    }
    expect(formattedTotal).not.toContain("228");
  });

  it("still seeds the real global variables", () => {
    const { evaluatedLines } = evaluateSheetWithSettings(
      "mwst",
      ratesInUsd,
      DEFAULT_TAPY_SETTINGS
    );

    const result = evaluatedLines[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(0.19, 5);
  });
});
