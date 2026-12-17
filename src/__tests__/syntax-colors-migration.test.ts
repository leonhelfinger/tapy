import { describe, expect, it } from "vitest";
import {
  DEFAULT_SYNTAX_COLORS,
  isLegacyDefaultSyntaxColors,
  mergeStoredSettings,
  SyntaxColorsSettings,
} from "@/lib/settings-store";

const LEGACY_DEFAULTS: SyntaxColorsSettings = {
  numbers: "blue",
  operators: "standard",
  variables: "green",
  units: "pink",
  comments: "gray",
  results: "blue",
};

describe("Migration der Syntaxfarben", () => {
  it("migriert ein Profil mit exakt den alten Defaults", () => {
    const merged = mergeStoredSettings({ syntaxColors: LEGACY_DEFAULTS });
    expect(merged.syntaxColors).toEqual(DEFAULT_SYNTAX_COLORS);
    expect(merged.syntaxColorsMigrated).toBe(true);
  });

  it("laesst jede bewusst gewaehlte Farbe unangetastet", () => {
    // Eine einzige Abweichung reicht, damit das ganze Profil unangetastet bleibt.
    const withCustomNumber: SyntaxColorsSettings = {
      ...LEGACY_DEFAULTS,
      numbers: "orange",
    };
    expect(mergeStoredSettings({ syntaxColors: withCustomNumber }).syntaxColors)
      .toEqual(withCustomNumber);

    // Wer die neuen Defaults schon hat und eine Farbe zurueckstellt, bleibt auch.
    const halfMigrated: SyntaxColorsSettings = {
      ...DEFAULT_SYNTAX_COLORS,
      units: "pink",
    };
    expect(mergeStoredSettings({ syntaxColors: halfMigrated }).syntaxColors)
      .toEqual(halfMigrated);
  });

  it("laeuft nach dem ersten Mal nicht wieder", () => {
    const merged = mergeStoredSettings({
      syntaxColors: LEGACY_DEFAULTS,
      syntaxColorsMigrated: true,
    });
    expect(merged.syntaxColors).toEqual(LEGACY_DEFAULTS);
    expect(merged.syntaxColorsMigrated).toBe(true);
  });

  it("erkennt die alten Defaults nur als Ganzes", () => {
    expect(isLegacyDefaultSyntaxColors(LEGACY_DEFAULTS)).toBe(true);
    expect(
      isLegacyDefaultSyntaxColors({ ...LEGACY_DEFAULTS, comments: "muted" })
    ).toBe(false);
    expect(isLegacyDefaultSyntaxColors(DEFAULT_SYNTAX_COLORS)).toBe(false);
  });
});
