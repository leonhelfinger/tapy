import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createSheetTagAction,
  setTagOnSheetsAction,
} from "@/hooks/sheets/sheets-tag-actions";
import { commitWorkspaceState } from "@/hooks/sheets/sheets-store";
import { STORAGE_KEY_WORKSPACE } from "@/hooks/sheets/sheets-types";
import {
  DEFAULT_FOLDERS,
  SheetDocument,
  SheetTag,
} from "@/types/sheets";

const tag = (id: string, name: string): SheetTag => ({
  id,
  name,
  color: "blue",
});

function sheet(index: number): SheetDocument {
  return {
    id: `sheet-${index}`,
    title: `Sheet ${index}`,
    content: "",
    updatedAt: 1,
    folderId: "folder-general",
  };
}

const store = new Map<string, string>();

function written(): {
  tags?: ReadonlyArray<SheetTag>;
  sheets?: ReadonlyArray<{ id?: string; tagIds?: ReadonlyArray<string> }>;
} {
  return JSON.parse(store.get(STORAGE_KEY_WORKSPACE) ?? "{}");
}

describe("Sammel-Aktion fuer Tags", () => {
  beforeEach(() => {
    store.clear();
    (globalThis as unknown as { window?: { localStorage?: unknown } }).window =
      {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
          removeItem: (key: string) => {
            store.delete(key);
          },
        },
      };
    /* Der Store haelt einen modulweiten Snapshot; ueber commitWorkspaceState
       bekommt jeder Test einen frischen, statt den vorherigen zu erben. */
    commitWorkspaceState({
      sheets: Array.from({ length: 10 }, (_, index) => sheet(index)),
      folders: DEFAULT_FOLDERS,
      activeSheetId: "sheet-0",
      viewMode: "list",
      openTabSheetIds: ["sheet-0"],
      tags: [tag("tag-work", "Arbeit")],
    });
  });

  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it("setzt den Tag in einem Commit auf alle markierten Sheets", () => {
    const ids = Array.from({ length: 10 }, (_, index) => `sheet-${index}`);

    setTagOnSheetsAction(ids, "tag-work", true);

    const sheets = written().sheets ?? [];
    expect(sheets).toHaveLength(10);
    expect(sheets.every((entry) => entry.tagIds?.includes("tag-work"))).toBe(
      true
    );
  });

  it("nimmt den Tag nur den markierten Sheets wieder ab", () => {
    setTagOnSheetsAction(["sheet-0", "sheet-1", "sheet-2"], "tag-work", true);
    setTagOnSheetsAction(["sheet-0", "sheet-1"], "tag-work", false);

    const sheets = written().sheets ?? [];
    const tagged = sheets.filter((entry) =>
      entry.tagIds?.includes("tag-work")
    );

    expect(tagged.map((entry) => entry.id)).toEqual(["sheet-2"]);
    expect(sheets.find((entry) => entry.id === "sheet-0")?.tagIds).toEqual([]);
  });

  it("schreibt einen neuen Tag einmal und findet ihn beim zweiten Mal", () => {
    const id = createSheetTagAction(tag("tag-new", "Neu"));
    const again = createSheetTagAction(tag("tag-other", " neu "));

    expect(id).toBe("tag-new");
    expect(again).toBe("tag-new");
    expect(written().tags?.map((entry) => entry.id)).toEqual([
      "tag-work",
      "tag-new",
    ]);
  });

  it("ignoriert Ids, die nicht im Workspace liegen", () => {
    setTagOnSheetsAction(["sheet-9", "sheet-gone"], "tag-work", true);

    const sheets = written().sheets ?? [];
    expect(
      sheets.filter((entry) => entry.tagIds?.includes("tag-work"))
    ).toHaveLength(1);
  });
});
