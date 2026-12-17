import type { StoredWorkspaceState } from "./sheets-types";

/**
 * Die drei Demo-Sheets, die Tapy bis 1.0 bei der ersten Installation angelegt
 * hat: erfundene Finanzen und — wichtiger — keine UUIDs. `ensureValidUuid`
 * hasht solche Start-IDs beim ersten Cloud-Sync deterministisch, alle Nutzer
 * bekämen also dieselbe `sheets_pkey`. Sie werden deshalb beim Laden entfernt.
 */
export const RETIRED_DEMO_SHEET_IDS: ReadonlySet<string> = new Set([
  "sheet-budget-1",
  "sheet-travel-2",
  "sheet-freelance-3",
]);

export function pruneRetiredDemoSheets(
  state: StoredWorkspaceState
): StoredWorkspaceState {
  const keptSheets = state.sheets.filter(
    (sheet) => !RETIRED_DEMO_SHEET_IDS.has(sheet.id)
  );
  if (keptSheets.length === state.sheets.length) return state;

  const sheets = keptSheets;
  const activeSheets = sheets.filter(
    (sheet) => typeof sheet.deletedAt !== "number"
  );
  const activeSheetId = activeSheets.some(
    (sheet) => sheet.id === state.activeSheetId
  )
    ? state.activeSheetId
    : (activeSheets[0]?.id ?? null);
  const openTabSheetIds = (state.openTabSheetIds ?? []).filter((id) =>
    sheets.some((sheet) => sheet.id === id)
  );

  return {
    ...state,
    sheets,
    activeSheetId,
    openTabSheetIds:
      openTabSheetIds.length > 0
        ? openTabSheetIds
        : activeSheetId === null
          ? []
          : [activeSheetId],
  };
}
