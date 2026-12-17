import { SheetDocument, SheetTag } from "@/types/sheets";
import { commitWorkspaceState, getClientSnapshot } from "./sheets-store";

/* Ein Tag, den die Leiste anlegt, existiert sofort: anders als im Formular
   gibt es hier kein Esc, das ihn noch verwerfen koennte. Doppelter Name
   (case-insensitiv) liefert den vorhandenen Tag zurueck, damit der Klick
   ihn direkt auf die Auswahl setzt. */
export function createSheetTagAction(tag: SheetTag): string {
  const current = getClientSnapshot();
  const tags = current.tags ?? [];
  const name = tag.name.trim().toLocaleLowerCase();
  const existing = tags.find(
    (entry) => entry.id === tag.id || entry.name.trim().toLocaleLowerCase() === name
  );
  if (existing !== undefined) return existing.id;
  commitWorkspaceState({ ...current, tags: [...tags, tag] });
  return tag.id;
}

function withTag(sheet: SheetDocument, tagId: string, enabled: boolean): SheetDocument {
  const currentIds = sheet.tagIds ?? [];
  const tagIds = enabled
    ? [...currentIds, tagId]
    : currentIds.filter((entry) => entry !== tagId);
  return { ...sheet, tagIds, updatedAt: Date.now() };
}

/* Eine Bulk-Aktion, ein Schreibvorgang: alle markierten Sheets bekommen den
   Tag in einem Commit, nicht in n — sonst schreibt die Leiste bei zehn
   Zeilen zehnmal in den Storage. */
export function setTagOnSheetsAction(
  sheetIds: ReadonlyArray<string>,
  tagId: string,
  enabled: boolean
): void {
  const current = getClientSnapshot();
  const targets = new Set(sheetIds);
  let changed = false;
  const nextSheets = current.sheets.map((sheet) => {
    if (!targets.has(sheet.id)) return sheet;
    const has = (sheet.tagIds ?? []).includes(tagId);
    if (has === enabled) return sheet;
    changed = true;
    return withTag(sheet, tagId, enabled);
  });
  if (!changed) return;
  commitWorkspaceState({ ...current, sheets: nextSheets });
}
