import { afterEach, describe, expect, it } from "vitest";
import { createSheetAction } from "@/hooks/sheets/sheets-crud-actions";
import { parseWorkspaceWithRecovery } from "@/hooks/sheets/sheets-storage";
import { STORAGE_KEY_WORKSPACE } from "@/hooks/sheets/sheets-types";
import { DEFAULT_FOLDERS, SheetTag, SheetTagColor } from "@/types/sheets";
import { selectSheetTags } from "@/components/my-sheets/tag-style";

const tag = (
  id: string,
  name: string,
  color: SheetTagColor = "purple"
): SheetTag => ({ id, name, color });

function workspaceJson(extra: Record<string, unknown>): string {
  return JSON.stringify({
    sheets: [
      {
        id: "sheet-a",
        title: "A",
        content: "",
        updatedAt: 1,
        folderId: "folder-general",
        tagIds: ["tag-1", 7, "tag-unknown"],
      },
    ],
    folders: DEFAULT_FOLDERS,
    activeSheetId: "sheet-a",
    viewMode: "list",
    openTabSheetIds: ["sheet-a"],
    ...extra,
  });
}

describe("sheet tags persist additively", () => {
  it("reads tags and sheet tag ids through the storage parser", () => {
    const state = parseWorkspaceWithRecovery(
      workspaceJson({ tags: [tag("tag-1", "Arbeit")] })
    );

    expect(state?.tags).toEqual([tag("tag-1", "Arbeit")]);
    /* Nicht-String-Ids fallen weg, das Sheet bleibt lesbar. */
    expect(state?.sheets[0].tagIds).toEqual(["tag-1", "tag-unknown"]);
  });

  it("drops tags with an unknown palette colour instead of failing", () => {
    const state = parseWorkspaceWithRecovery(
      workspaceJson({
        tags: [tag("tag-1", "Arbeit"), { id: "tag-2", name: "X", color: "neon" }],
      })
    );

    expect(state?.tags?.map((entry) => entry.id)).toEqual(["tag-1"]);
  });

  it("loads an old workspace without a tags field unchanged", () => {
    const state = parseWorkspaceWithRecovery(workspaceJson({}));

    expect(state?.tags).toEqual([]);
    expect(state?.sheets).toHaveLength(1);
    expect(state?.activeSheetId).toBe("sheet-a");
  });

  it("resolves only the tags a sheet really carries", () => {
    const tags = [tag("tag-1", "Arbeit"), tag("tag-2", "Privat", "green")];

    expect(
      selectSheetTags(tags, {
        id: "sheet-a",
        title: "A",
        content: "",
        updatedAt: 1,
        tagIds: ["tag-2", "tag-gone"],
      }).map((entry) => entry.id)
    ).toEqual(["tag-2"]);
    expect(
      selectSheetTags(tags, { id: "b", title: "B", content: "", updatedAt: 1 })
    ).toEqual([]);
  });
});

describe("tag ids have no storage cap", () => {
  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it("keeps every assigned tag id on create, beyond eight", () => {
    const store = new Map<string, string>();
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
    const tags = Array.from({ length: 12 }, (_, index) =>
      tag(`tag-${index}`, `T${index}`)
    );
    store.set(
      STORAGE_KEY_WORKSPACE,
      JSON.stringify({
        sheets: [],
        folders: DEFAULT_FOLDERS,
        activeSheetId: null,
        viewMode: "list",
        openTabSheetIds: [],
        tags,
      })
    );

    createSheetAction(undefined, "Viele Tags", "", {
      tagIds: tags.map((entry) => entry.id),
    });

    const written = JSON.parse(store.get(STORAGE_KEY_WORKSPACE) ?? "{}") as {
      sheets?: ReadonlyArray<{ title?: string; tagIds?: ReadonlyArray<string> }>;
    };
    const created = written.sheets?.find(
      (sheet) => sheet.title === "Viele Tags"
    );

    /* §6k: der Speicher deckelt nicht, nur die Anzeige zeigt drei Chips. */
    expect(created?.tagIds).toHaveLength(12);
  });
});
