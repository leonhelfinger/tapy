import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeWorkspaceState } from "@/hooks/sheets/sheets-store";
import { parseWorkspaceWithRecovery } from "@/hooks/sheets/sheets-storage";
import { DEFAULT_FOLDERS, SheetDocument } from "@/types/sheets";

function sheet(id: string, deletedAt: number | null = null): SheetDocument {
  return {
    id,
    title: id,
    content: "",
    updatedAt: 1,
    folderId: "folder-general",
    deletedAt,
  };
}

const read = (file: string): string =>
  readFileSync(join(process.cwd(), file), "utf8");

describe("zero sheets is a valid workspace", () => {
  it("keeps an empty workspace empty", () => {
    const state = normalizeWorkspaceState({
      sheets: [],
      folders: DEFAULT_FOLDERS,
      activeSheetId: "gone",
      viewMode: "list",
      openTabSheetIds: ["gone"],
    });

    expect(state.activeSheetId).toBeNull();
    expect(state.openTabSheetIds).toEqual([]);
  });

  it("treats an all-trashed workspace as empty", () => {
    const state = normalizeWorkspaceState({
      sheets: [sheet("a", 1), sheet("b", 2)],
      folders: DEFAULT_FOLDERS,
      activeSheetId: "a",
      viewMode: "list",
      openTabSheetIds: ["a", "b"],
    });

    expect(state.activeSheetId).toBeNull();
    expect(state.openTabSheetIds).toEqual([]);
  });

  it("still repairs a dangling id while sheets exist", () => {
    const state = normalizeWorkspaceState({
      sheets: [sheet("a")],
      folders: DEFAULT_FOLDERS,
      activeSheetId: "gone",
      viewMode: "list",
      openTabSheetIds: [],
    });

    expect(state.activeSheetId).toBe("a");
    expect(state.openTabSheetIds).toEqual(["a"]);
  });

  it("loads a stored empty workspace instead of falling back to a sheet", () => {
    const raw = JSON.stringify({
      sheets: [],
      folders: [],
      activeSheetId: null,
      openTabSheetIds: [],
    });
    const parsed = parseWorkspaceWithRecovery(raw);

    expect(parsed?.sheets).toEqual([]);
    expect(parsed?.activeSheetId).toBeNull();
    expect(parsed?.openTabSheetIds).toEqual([]);
  });
});

describe("zero sheets view", () => {
  it("opens the view once per empty transition, not after a deliberate close", () => {
    const hook = read("src/hooks/use-zero-sheets-view.ts");
    expect(hook).toContain("autoOpened.current = true;");
    expect(hook).toContain("if (!wasActive && autoOpened.current) return;");
    expect(hook).toContain("openMySheets();");
  });

  it("offers the existing empty keys on the card, no editor", () => {
    const surface = read("src/components/editor/empty-workspace-surface.tsx");
    expect(surface).toContain("translations.mySheetsEmpty");
    expect(surface).toContain("translations.newSheet");
    expect(surface).not.toContain("mySheetsEmptyHint");
    expect(surface).not.toContain("textarea");
  });
});
