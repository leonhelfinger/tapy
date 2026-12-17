import { describe, expect, it } from "vitest";
import {
  RETIRED_DEMO_SHEET_IDS,
  pruneRetiredDemoSheets,
} from "@/hooks/sheets/sheets-migration";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import type { SheetDocument } from "@/types/sheets";
import { DEFAULT_FOLDERS, DEFAULT_FOLDER_ID } from "@/types/sheets";

function makeSheet(id: string, content = ""): SheetDocument {
  return {
    id,
    title: "Sheet",
    folderId: DEFAULT_FOLDER_ID,
    content,
    updatedAt: 1,
    deletedAt: null,
  };
}

function makeState(
  sheets: ReadonlyArray<SheetDocument>,
  activeSheetId: string,
  openTabSheetIds?: ReadonlyArray<string>
): StoredWorkspaceState {
  return {
    sheets,
    folders: DEFAULT_FOLDERS,
    activeSheetId,
    viewMode: "list",
    openTabSheetIds,
  };
}

describe("retired demo sheets", () => {
  it("drops the three demo sheets from an existing workspace", () => {
    expect([...RETIRED_DEMO_SHEET_IDS]).toEqual([
      "sheet-budget-1",
      "sheet-travel-2",
      "sheet-freelance-3",
    ]);
    const keptSheet = makeSheet("2f7c9b16-3d1e-4a5f-8c2b-9e0d1a4b6c7d", "mwst");
    const state = pruneRetiredDemoSheets(
      makeState(
        [
          makeSheet("sheet-budget-1", "Warmmiete: 850"),
          makeSheet("sheet-travel-2", "Flug: 420"),
          keptSheet,
          makeSheet("sheet-freelance-3", "Tagessatz: 760"),
        ],
        "sheet-travel-2",
        ["sheet-budget-1", keptSheet.id]
      )
    );

    expect(state.sheets.map((sheet) => sheet.id)).toEqual([keptSheet.id]);
    expect(state.activeSheetId).toBe(keptSheet.id);
    expect(state.openTabSheetIds).toEqual([keptSheet.id]);
  });

  it("leaves an empty workspace empty instead of creating a sheet", () => {
    const state = pruneRetiredDemoSheets(
      makeState(
        [makeSheet("sheet-budget-1"), makeSheet("sheet-travel-2")],
        "sheet-budget-1"
      )
    );

    expect(state.sheets).toEqual([]);
    expect(state.activeSheetId).toBeNull();
  });

  it("leaves a workspace without demo ids untouched", () => {
    const sheets = [
      makeSheet("2f7c9b16-3d1e-4a5f-8c2b-9e0d1a4b6c7d"),
      makeSheet("9a1b2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d"),
    ];
    const state = makeState(sheets, sheets[1].id);

    expect(pruneRetiredDemoSheets(state)).toBe(state);
  });
});
