import { describe, expect, it } from "vitest";
import { createInitialSheets, createSheetId } from "@/lib/sheet-utils";

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("Erststart ohne Demo-Daten", () => {
  it("zeigt genau ein leeres Sheet statt erfundener Finanzen", () => {
    const sheets = createInitialSheets();

    expect(sheets).toHaveLength(1);
    expect(sheets[0].content.trim()).toBe("");
    expect(sheets[0].title).toBe("Sheet 1");
    expect(sheets[0].deletedAt).toBeNull();
  });

  it("vergibt echte UUIDs statt deterministischer IDs", () => {
    const firstId = createSheetId();
    const secondId = createSheetId();

    expect(firstId).toMatch(UUID_V4_PATTERN);
    expect(secondId).toMatch(UUID_V4_PATTERN);
    expect(firstId).not.toBe(secondId);
    expect(createInitialSheets()[0].id).toMatch(UUID_V4_PATTERN);
  });
});
