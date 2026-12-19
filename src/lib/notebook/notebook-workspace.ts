import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import type { LoadedNotebook } from "@/lib/notebook/notebook-adapter";
import type { NotebookHistoryEntry } from "@/lib/notebook/notebook-manifest";
import { TAPY_FORMAT_VERSION, type TapyNote } from "@/lib/notebook/tapy-format";
import {
  DEFAULT_FOLDER_ID,
  DEFAULT_FOLDERS,
  SheetDocument,
  SheetFolder,
  SheetTag,
} from "@/types/sheets";

/** Converts a live workspace sheet into a `.tapy` note, preserving unknown frontmatter from its base note. */
export function noteFromSheet(sheet: SheetDocument, base?: TapyNote): TapyNote {
  const unknown: Record<string, unknown> = {
    ...(base?.unknownFrontmatter ?? {}),
  };
  if (typeof sheet.deletedAt === "number") unknown.deletedAt = sheet.deletedAt;
  else delete unknown.deletedAt;
  if (sheet.isLocked !== undefined) unknown.isLocked = sheet.isLocked;
  else delete unknown.isLocked;
  if (sheet.isOfflineAvailable !== undefined) {
    unknown.isOfflineAvailable = sheet.isOfflineAvailable;
  } else delete unknown.isOfflineAvailable;
  if (sheet.userId !== undefined) unknown.userId = sheet.userId;
  else delete unknown.userId;

  const history = sheet.history ?? [];
  const historyTimestamps = history
    .map((entry) => entry.timestamp)
    .filter((timestamp) => Number.isFinite(timestamp));
  const createdAt =
    base?.createdAt ??
    (historyTimestamps.length > 0
      ? Math.min(...historyTimestamps)
      : sheet.updatedAt);
  return {
    id: sheet.id,
    title: sheet.title,
    folder: sheet.folderId ?? base?.folder ?? DEFAULT_FOLDER_ID,
    tags: [...(sheet.tagIds ?? base?.tags ?? [])],
    createdAt,
    updatedAt: sheet.updatedAt,
    pinned: sheet.isFavorite === true,
    trashed: typeof sheet.deletedAt === "number",
    formatVersion: TAPY_FORMAT_VERSION,
    ...(base?.locale !== undefined ? { locale: base.locale } : {}),
    unknownFrontmatter: unknown,
    body: sheet.content,
  };
}

function sheetFromNote(
  note: TapyNote,
  history: ReadonlyArray<NotebookHistoryEntry> | undefined,
  forceTrashed: boolean
): SheetDocument {
  const unknown = note.unknownFrontmatter;
  const trashed = forceTrashed || note.trashed;
  const deletedAt =
    typeof unknown.deletedAt === "number" ? unknown.deletedAt : note.updatedAt;
  const historyNewestFirst =
    history && history.length > 0 ? [...history].reverse() : undefined;
  return {
    id: note.id,
    title: note.title,
    content: note.body,
    updatedAt: note.updatedAt,
    folderId: note.folder,
    ...(note.tags.length > 0 ? { tagIds: [...note.tags] } : {}),
    ...(note.pinned ? { isFavorite: true } : {}),
    ...(typeof unknown.isLocked === "boolean"
      ? { isLocked: unknown.isLocked }
      : {}),
    ...(typeof unknown.isOfflineAvailable === "boolean"
      ? { isOfflineAvailable: unknown.isOfflineAvailable }
      : {}),
    ...(typeof unknown.userId === "string" ? { userId: unknown.userId } : {}),
    ...(trashed ? { deletedAt } : {}),
    ...(historyNewestFirst ? { history: historyNewestFirst } : {}),
  } satisfies SheetDocument;
}

/**
 * Converts a loaded notebook (+ sidecar histories) into the StoredWorkspaceState
 * consumed by Tapy's existing UI/store. Keeps the current active sheet/tabs when
 * they still exist; otherwise falls back to the first active note.
 */
export function workspaceFromNotebook(
  notebook: LoadedNotebook,
  historiesById: Readonly<Record<string, ReadonlyArray<NotebookHistoryEntry>>>,
  previous: StoredWorkspaceState
): StoredWorkspaceState {
  const activeSheets = notebook.notes
    .filter((note) => !note.trashed)
    .map((note) => sheetFromNote(note, historiesById[note.id], false));
  const trashedSheets = notebook.trashedNotes.map((note) =>
    sheetFromNote(note, historiesById[note.id], true)
  );
  const allSheets = [...activeSheets, ...trashedSheets];
  const activeIds = new Set(activeSheets.map((sheet) => sheet.id));
  const activeSheetId =
    previous.activeSheetId !== null && activeIds.has(previous.activeSheetId)
      ? previous.activeSheetId
      : (activeSheets[0]?.id ?? null);
  const filteredTabs = (previous.openTabSheetIds ?? []).filter((id) =>
    activeIds.has(id)
  );
  const openTabSheetIds =
    filteredTabs.length > 0
      ? filteredTabs
      : activeSheetId === null
        ? []
        : [activeSheetId];
  const folders: SheetFolder[] =
    notebook.manifest.folders.length > 0
      ? notebook.manifest.folders.map((folder) => ({ ...folder }))
      : DEFAULT_FOLDERS.map((folder) => ({ ...folder }));
  const tags: SheetTag[] = (notebook.manifest.tags ?? []).map((tag) => ({
    ...tag,
  }));
  return {
    sheets: allSheets,
    folders,
    activeSheetId,
    viewMode: "list",
    openTabSheetIds,
    tags,
    revision: previous.revision ?? 0,
  };
}
