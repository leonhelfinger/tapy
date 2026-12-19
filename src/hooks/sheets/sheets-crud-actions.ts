import {
  getClientSettingsSnapshot,
  TrashRetentionSetting,
} from "@/lib/settings-store";
import { getTranslations } from "@/lib/i18n";
import { createBlankSheetDocument, createSheetId } from "@/lib/sheet-utils";
import {
  CreateSheetOptions,
  DEFAULT_FOLDER_ID,
  SheetDocument,
} from "@/types/sheets";
import { recordTombstone } from "./sheets-storage";
import {
  clearWorkspaceLoadIssue,
  commitWorkspaceState,
  getClientSnapshot,
  normalizeWorkspaceState,
  updateSingleSheet,
} from "./sheets-store";
import {
  createResetWorkspaceState,
  StoredWorkspaceState,
} from "./sheets-types";

/* Ein Workspace ohne aktives Blatt hat keine Tabs — nie [null]. */
function tabsOf(state: StoredWorkspaceState): ReadonlyArray<string> {
  if (state.openTabSheetIds) return state.openTabSheetIds;
  return state.activeSheetId === null ? [] : [state.activeSheetId];
}

export function selectSheetAction(sheetId: string): void {
  const current = getClientSnapshot();
  const existingTabs = tabsOf(current);
  const nextTabs = existingTabs.includes(sheetId)
    ? existingTabs
    : [...existingTabs, sheetId];
  commitWorkspaceState({
    ...current,
    activeSheetId: sheetId,
    openTabSheetIds: nextTabs,
  });
}

export function openTabAction(sheetId: string): void {
  selectSheetAction(sheetId);
}

export function closeTabAction(sheetId: string): void {
  const current = getClientSnapshot();
  const existingTabs = tabsOf(current);
  const nextTabs = existingTabs.filter((id) => id !== sheetId);
  const firstOpenSheet = current.sheets.find(
    (sheet) => typeof sheet.deletedAt !== "number"
  );
  const fallbackTabs =
    nextTabs.length > 0 ? nextTabs : firstOpenSheet ? [firstOpenSheet.id] : [];
  const nextActive =
    current.activeSheetId === sheetId
      ? (fallbackTabs[fallbackTabs.length - 1] ?? null)
      : current.activeSheetId;
  commitWorkspaceState({
    ...current,
    activeSheetId: nextActive,
    openTabSheetIds: fallbackTabs,
  });
}

export function createSheetAction(
  folderId: string = DEFAULT_FOLDER_ID,
  initialTitle?: string,
  initialContent?: string,
  options: CreateSheetOptions = {}
): void {
  const current = getClientSnapshot();
  const activeCount = current.sheets.filter(
    (s) => typeof s.deletedAt !== "number"
  ).length;
  const blank = createBlankSheetDocument(activeCount + 1, folderId);
  const existingTags = current.tags ?? [];
  const newTags = (options.newTags ?? []).filter(
    (tag) => !existingTags.some((existing) => existing.id === tag.id)
  );
  const tags = [...existingTags, ...newTags];
  const knownTagIds = new Set(tags.map((tag) => tag.id));
  const tagIds = Array.from(new Set(options.tagIds ?? [])).filter((tagId) =>
    knownTagIds.has(tagId)
  );
  const newSheet: SheetDocument = {
    ...blank,
    ...(initialTitle ? { title: initialTitle } : {}),
    ...(initialContent !== undefined ? { content: initialContent } : {}),
    ...(tagIds.length > 0 ? { tagIds } : {}),
  };
  const nextFolders = current.folders.map((folder) =>
    folder.id === folderId ? { ...folder, isCollapsed: false } : folder
  );
  const existingTabs = tabsOf(current);
  commitWorkspaceState({
    ...current,
    folders: nextFolders,
    tags,
    sheets: [newSheet, ...current.sheets],
    activeSheetId: newSheet.id,
    openTabSheetIds: [...existingTabs, newSheet.id],
  });
}

export function duplicateSheetAction(sheetId: string): void {
  const current = getClientSnapshot();
  const original = current.sheets.find((s) => s.id === sheetId);
  if (!original) return;
  const duplicated: SheetDocument = {
    ...original,
    id: createSheetId(),
    title: `${original.title} ${getTranslations(getClientSettingsSnapshot().language).sheetDuplicateSuffix}`,
    updatedAt: Date.now(),
  };
  const existingTabs = tabsOf(current);
  commitWorkspaceState({
    ...current,
    sheets: [duplicated, ...current.sheets],
    activeSheetId: duplicated.id,
    openTabSheetIds: [...existingTabs, duplicated.id],
  });
}

export function toggleFavoriteSheetAction(sheetId: string): void {
  updateSingleSheet(sheetId, (sheet) => ({
    ...sheet,
    isFavorite: !sheet.isFavorite,
    updatedAt: Date.now(),
  }));
}

export function toggleLockSheetAction(sheetId: string): void {
  updateSingleSheet(sheetId, (sheet) => ({
    ...sheet,
    isLocked: !sheet.isLocked,
    updatedAt: Date.now(),
  }));
}

/* Ein nie gesetzter Wert ist "nicht offline verfuegbar": `?? true` hat den
   ersten Klick umgedreht, sodass das Menue von undefined auf false sprang und
   erst der zweite Klick etwas sichtbar machte. */
export function nextOfflineAvailable(current: boolean | undefined): boolean {
  return !(current ?? false);
}

export function toggleOfflineAvailableAction(sheetId: string): void {
  updateSingleSheet(sheetId, (sheet) => ({
    ...sheet,
    isOfflineAvailable: nextOfflineAvailable(sheet.isOfflineAvailable),
    updatedAt: Date.now(),
  }));
}

export function renameSheetAction(sheetId: string, nextTitle: string): void {
  const trimmedTitle = nextTitle.trim();
  if (trimmedTitle.length === 0) return;
  updateSingleSheet(sheetId, (sheet) => ({
    ...sheet,
    title: trimmedTitle,
    updatedAt: Date.now(),
  }));
}

export function moveSheetToTrashOrDeleteAction(
  sheetId: string,
  retention: TrashRetentionSetting
): void {
  const current = getClientSnapshot();
  if (retention === "immediate") {
    recordTombstone(sheetId);
    const remaining = current.sheets.filter((sheet) => sheet.id !== sheetId);
    commitWorkspaceState(
      normalizeWorkspaceState({ ...current, sheets: remaining })
    );
    return;
  }
  const markedSheets = current.sheets.map((sheet) =>
    sheet.id === sheetId
      ? { ...sheet, deletedAt: Date.now(), updatedAt: Date.now() }
      : sheet
  );
  commitWorkspaceState(
    normalizeWorkspaceState({ ...current, sheets: markedSheets })
  );
}

export function restoreSheetAction(sheetId: string): void {
  const current = getClientSnapshot();
  const validFolderIds = new Set(current.folders.map((f) => f.id));
  const nextSheets = current.sheets.map((sheet) => {
    if (sheet.id !== sheetId) return sheet;
    const folderId =
      sheet.folderId && validFolderIds.has(sheet.folderId)
        ? sheet.folderId
        : DEFAULT_FOLDER_ID;
    return { ...sheet, folderId, deletedAt: null, updatedAt: Date.now() };
  });
  const existingTabs = tabsOf(current);
  const nextTabs = existingTabs.includes(sheetId)
    ? existingTabs
    : [...existingTabs, sheetId];
  commitWorkspaceState({
    ...current,
    sheets: nextSheets,
    activeSheetId: sheetId,
    openTabSheetIds: nextTabs,
  });
}

export function permanentlyDeleteSheetAction(sheetId: string): void {
  recordTombstone(sheetId);
  const current = getClientSnapshot();
  const remaining = current.sheets.filter((sheet) => sheet.id !== sheetId);
  commitWorkspaceState(
    normalizeWorkspaceState({ ...current, sheets: remaining })
  );
}

export function resetToDefaultSheetsAction(): void {
  // Ein expliziter Reset ersetzt den Workspace; er darf nicht mit einem
  // gleichzeitig offenen Tab zurückgemergt werden. Ein Recovery-Reset
  // beendet außerdem den blockierten Ladezustand.
  clearWorkspaceLoadIssue();
  commitWorkspaceState(createResetWorkspaceState(), { replace: true });
}
