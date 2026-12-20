import { describe, expect, it } from "vitest";
import {
  CalculationContext,
  SuccessfulCalculation,
  evaluateSheet,
} from "@/engine";
import { isSupportedDropFile } from "@/hooks/use-file-drop";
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
  line: string,
  locale: NumberFormatLocale = "en-US"
): number {
  const result = evaluateSheet([line], contextFor(locale))[0]
    .calculationResult as SuccessfulCalculation;
  expect(result.status).toBe("Success");
  return result.computedValue;
}

describe("QA-16 — scientific notation and numeric separators", () => {
  it("parses scientific notation incl. sign and uppercase E", () => {
    expect(valueOf("1e3")).toBe(1000);
    expect(valueOf("1e-3")).toBeCloseTo(0.001, 12);
    expect(valueOf("1e3+2")).toBe(1002);
    expect(valueOf("1E3")).toBe(1000);
    expect(valueOf("2.5e3")).toBe(2500);
    expect(valueOf("1e+3")).toBe(1000);
    expect(valueOf("1e-400")).toBe(0);
  });

  it("applies the locale mantissa grammar before the exponent", () => {
    expect(valueOf("1,000e3", "en-US")).toBe(1_000_000);
    expect(valueOf("1.000e3", "de-DE")).toBe(1_000_000);
    expect(valueOf("1,5e3", "de-DE")).toBe(1500);
    expect(valueOf("1'000e3", "de-CH")).toBe(1_000_000);
  });

  it("rejects underscore number separators instead of computing 1 + 1", () => {
    const result = evaluateSheet(["1_000+1"], contextFor("en-US"))[0]
      .calculationResult;
    expect(result.status).toBe("Error");
    if (result.status === "Error") {
      expect(result.errorCode).toBe("unexpected-token");
      expect(result.errorParams?.token).toBe("1_000");
    }
  });
});

describe("QA-20 — date-like literals do not silently become arithmetic", () => {
  it("rejects ISO and dotted/slashed date literals", () => {
    for (const line of [
      "2026-12-19",
      "2026-12-20 - 2026-12-19",
      "2026-12-19 + 3 days",
      "19.12.2026",
      "12/19/2026",
    ]) {
      const result = evaluateSheet([line], contextFor("en-US"))[0]
        .calculationResult;
      expect(result.status).toBe("Error");
      if (result.status === "Error") {
        expect(result.errorCode).toBe("unexpected-token");
      }
    }
  });

  it("rejects a date line with a label instead of computing 1994", () => {
    expect(
      evaluateSheet(["Meeting 2026-12-19"], contextFor("en-US"))[0]
        .calculationResult.status
    ).toBe("Error");
  });

  it("keeps documented label-only unit arithmetic unchanged", () => {
    expect(valueOf("5 km + 3 km")).toBe(8);
    expect(valueOf("2 h + 30 min")).toBe(32);
  });

  it("does not mistake a plain fraction for a slashed date", () => {
    expect(valueOf("1/2.34")).toBeCloseTo(1 / 2.34, 12);
  });
});

describe("QA-29 — file drop accepts only text/.tapy files", () => {
  it("accepts .tapy, .txt, .md and text MIME files", () => {
    expect(isSupportedDropFile({ name: "Budget.tapy", type: "" })).toBe(true);
    expect(isSupportedDropFile({ name: "notes.txt", type: "text/plain" })).toBe(
      true
    );
    expect(isSupportedDropFile({ name: "notes.md", type: "" })).toBe(true);
    expect(
      isSupportedDropFile({ name: "clipboard", type: "text/plain" })
    ).toBe(true);
  });

  it("rejects images, archives and arbitrary binaries", () => {
    expect(isSupportedDropFile({ name: "photo.png", type: "image/png" })).toBe(
      false
    );
    expect(
      isSupportedDropFile({ name: "archive.zip", type: "application/zip" })
    ).toBe(false);
    expect(
      isSupportedDropFile({ name: "Tapy.dmg", type: "application/octet-stream" })
    ).toBe(false);
  });
});
