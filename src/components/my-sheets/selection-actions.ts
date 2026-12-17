import { Selection } from "@/components/my-sheets/selection";
import { SheetDocument } from "@/types/sheets";

/* Favorit ist eine Bulk-Aktion: sind schon alle gewaehlt, loest sie alle,
   sonst setzt sie alle — Linear schaltet die Menge, nicht die Einzelzeile. */
export function toggleFavoriteForSelection(
  sheets: ReadonlyArray<SheetDocument>,
  selected: Selection,
  onToggleFavorite: (sheetId: string) => void
): void {
  const allFavorite = [...selected].every(
    (sheetId) =>
      sheets.find((sheet) => sheet.id === sheetId)?.isFavorite === true
  );
  const target = !allFavorite;
  for (const sheetId of selected) {
    const sheet = sheets.find((entry) => entry.id === sheetId);
    if (sheet !== undefined && (sheet.isFavorite === true) !== target) {
      onToggleFavorite(sheetId);
    }
  }
}

function selectedSheets(
  sheets: ReadonlyArray<SheetDocument>,
  selected: Selection
): ReadonlyArray<SheetDocument> {
  return sheets.filter((sheet) => selected.has(sheet.id));
}

/* Die Tags, die jedes markierte Sheet traegt — nur sie bekommen im Menue ein
   Haekchen. */
export function sharedTagIds(
  sheets: ReadonlyArray<SheetDocument>,
  selected: Selection
): ReadonlyArray<string> {
  const marked = selectedSheets(sheets, selected);
  if (marked.length === 0) return [];
  return (marked[0].tagIds ?? []).filter((tagId) =>
    marked.every((sheet) => (sheet.tagIds ?? []).includes(tagId))
  );
}

/* Ein Klick schaltet die Menge wie beim Favoriten: tragen alle markierten
   Sheets den Tag, nimmt er ihn allen, sonst bekommen ihn alle. */
export function toggleTagForSelection(
  sheets: ReadonlyArray<SheetDocument>,
  selected: Selection,
  tagId: string
): { readonly enabled: boolean; readonly sheetIds: ReadonlyArray<string> } {
  const marked = selectedSheets(sheets, selected);
  const all = marked.length > 0 &&
    marked.every((sheet) => (sheet.tagIds ?? []).includes(tagId));
  return { enabled: !all, sheetIds: marked.map((sheet) => sheet.id) };
}
