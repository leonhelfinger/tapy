import { describe, expect, it } from "vitest";
import { evaluateSheetWithSettings } from "@/lib/editor-settings-helpers";
import {
  DEFAULT_GLOBAL_VARIABLES,
  GlobalVariableEntry,
} from "@/lib/global-variables";
import {
  DEFAULT_TAPY_SETTINGS,
  mergeStoredSettings,
  TapySettings,
} from "@/lib/settings-store";
import type { FailedCalculation, SuccessfulCalculation } from "@/engine";

const ratesInUsd = { USD: 1, EUR: 1.08 };

function evaluateLine(line: string, settings: TapySettings = DEFAULT_TAPY_SETTINGS) {
  return evaluateSheetWithSettings(line, ratesInUsd, settings).evaluatedLines[0]
    .calculationResult;
}

describe("global variables in Tapy 1.0", () => {
  it("ships only the visible, editable mwst default", () => {
    expect(DEFAULT_GLOBAL_VARIABLES.map((entry) => entry.id)).toEqual([
      "var-mwst",
    ]);
  });

  it("keeps mwst at 0.19", () => {
    const result = evaluateLine("mwst") as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(0.19, 5);
  });

  it.each(["tagessatz", "rabatt"])(
    "does not invent a value for %s",
    (name) => {
      const result = evaluateLine(`${name} + 1`) as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result).not.toHaveProperty("computedValue");
      if (result.status === "Error") {
        expect(result.errorMessage).toContain("Unbekannte Variable");
      }
      expect(evaluateLine(name).status).not.toBe("Success");
    }
  );

  it("drops retired variables that are already in localStorage", () => {
    const stored: ReadonlyArray<GlobalVariableEntry> = [
      { id: "var-mwst", name: "mwst", value: "19%" },
      { id: "var-rabatt", name: "rabatt", value: "10%" },
      { id: "var-tagessatz", name: "tagessatz", value: "760 EUR" },
    ];

    const merged = mergeStoredSettings({ globalVariables: stored });

    expect(merged.globalVariables.map((entry) => entry.id)).toEqual([
      "var-mwst",
    ]);
    expect(evaluateLine("tagessatz + 1", merged).status).toBe("Error");
    expect(evaluateLine("rabatt + 1", merged).status).toBe("Error");
    const mwst = evaluateLine("mwst", merged) as SuccessfulCalculation;
    expect(mwst.computedValue).toBeCloseTo(0.19, 5);
  });

  it("keeps variables the user added themselves", () => {
    const merged = mergeStoredSettings({
      globalVariables: [
        { id: "var-1712345-2", name: "stundensatz", value: "95 EUR" },
      ],
    });

    expect(merged.globalVariables).toHaveLength(1);
    const result = evaluateLine("stundensatz", merged) as SuccessfulCalculation;
    expect(result.computedValue).toBeCloseTo(95, 5);
  });
});
