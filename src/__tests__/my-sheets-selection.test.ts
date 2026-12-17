import { describe, expect, it } from "vitest";
import {
  sharedTagIds,
  toggleTagForSelection,
} from "@/components/my-sheets/selection-actions";
import {
  pruneSelection,
  selectRange,
  selectionState,
  toggleFilterSelection,
  toggleSelection,
} from "@/components/my-sheets/selection";

const IDS = ["a", "b", "c", "d"];

describe("Auswahl in Meine Sheets", () => {
  it("schaltet eine Zeile ein und wieder aus", () => {
    const once = toggleSelection(new Set<string>(), "b");
    expect([...once]).toEqual(["b"]);
    expect([...toggleSelection(once, "b")]).toEqual([]);
  });

  it("waehlt mit Shift den Bereich vom Anker in beide Richtungen", () => {
    expect([...selectRange(IDS, "b", "d")]).toEqual(["b", "c", "d"]);
    expect([...selectRange(IDS, "d", "b")]).toEqual(["b", "c", "d"]);
    expect([...selectRange(IDS, null, "c")]).toEqual(["c"]);
  });

  it("behaelt nach einem Filterwechsel nur sichtbare Zeilen", () => {
    const selected = new Set(["a", "d"]);
    expect([...pruneSelection(selected, ["a", "b"])]).toEqual(["a"]);
    expect(pruneSelection(selected, ["a", "d"]).size).toBe(2);
  });
});

describe("Kopf-Checkbox", () => {
  it("kennt leer, halb und gesetzt gegen den sichtbaren Filter", () => {
    expect(selectionState(new Set(), IDS)).toBe("none");
    expect(selectionState(new Set(["b"]), IDS)).toBe("some");
    expect(selectionState(new Set(IDS), IDS)).toBe("all");
    expect(selectionState(new Set(["b", "zzz"]), IDS.slice(1))).toBe("some");
    expect(selectionState(new Set(["a", "b", "c", "d", "zzz"]), IDS)).toBe("all");
  });

  it("waehlt bei leer und halb alle Filterzeilen, bei gesetzt keine", () => {
    expect([...toggleFilterSelection(new Set(), IDS)]).toEqual(IDS);
    expect([...toggleFilterSelection(new Set(["b"]), IDS)].sort()).toEqual(IDS);
    expect([...toggleFilterSelection(new Set(IDS), IDS)]).toEqual([]);
  });

  it("laesst Zeilen ausserhalb des Filters unberuehrt", () => {
    const next = toggleFilterSelection(new Set(["zzz"]), IDS);
    expect(next.has("zzz")).toBe(true);
    expect([...toggleFilterSelection(next, IDS)]).toEqual(["zzz"]);
  });
});

describe("Tag auf die Auswahl", () => {
  const sheets = [
    { id: "a", title: "A", content: "", updatedAt: 1, tagIds: ["t1", "t2"] },
    { id: "b", title: "B", content: "", updatedAt: 1, tagIds: ["t1"] },
    { id: "c", title: "C", content: "", updatedAt: 1 },
  ];

  it("zeigt nur Tags, die jedes markierte Sheet traegt", () => {
    expect([...sharedTagIds(sheets, new Set(["a", "b"]))]).toEqual(["t1"]);
    expect([...sharedTagIds(sheets, new Set(["a"]))]).toEqual(["t1", "t2"]);
    expect([...sharedTagIds(sheets, new Set())]).toEqual([]);
  });

  it("setzt, solange nicht alle ihn tragen, und entfernt erst danach", () => {
    const partial = toggleTagForSelection(sheets, new Set(["a", "b"]), "t2");
    expect(partial).toEqual({ enabled: true, sheetIds: ["a", "b"] });
    expect(toggleTagForSelection(sheets, new Set(["a"]), "t2").enabled).toBe(
      false
    );
    expect(toggleTagForSelection(sheets, new Set(["a", "b"]), "t3").enabled).toBe(
      true
    );
  });
});
