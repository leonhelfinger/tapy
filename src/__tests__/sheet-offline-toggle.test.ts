import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { nextOfflineAvailable } from "@/hooks/sheets/sheets-crud-actions";

/* QA fand den Fehler im Zeilen-Menue: "Offline verfuegbar" brauchte zwei
   Klicks, weil der nie gesetzte Wert als `true` gelesen wurde. Der erste
   Klick muss den Wert sichtbar auf true setzen. */
describe("Offline verfuegbar im Zeilen-Menue", () => {
  it("setzt beim ersten Klick true, wenn noch nichts gespeichert war", () => {
    expect(nextOfflineAvailable(undefined)).toBe(true);
  });

  it("dreht danach bei jedem weiteren Klick um", () => {
    expect(nextOfflineAvailable(true)).toBe(false);
    expect(nextOfflineAvailable(false)).toBe(true);
  });

  it("liest den gespeicherten Zustand im Aktionszweig, nicht einen Vorgabewert", () => {
    const source = readFileSync(
      path.join(process.cwd(), "src/hooks/sheets/sheets-crud-actions.ts"),
      "utf8"
    );
    expect(source).toContain(
      "isOfflineAvailable: nextOfflineAvailable(sheet.isOfflineAvailable)"
    );
    expect(source).not.toContain("isOfflineAvailable ?? true");
  });
});
