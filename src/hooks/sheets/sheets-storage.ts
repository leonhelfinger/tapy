import {
  DEFAULT_FOLDERS,
  DEFAULT_FOLDER_ID,
  isSheetTagColor,
  SheetDocument,
  SheetFolder,
  SheetTag,
  SidebarViewMode,
} from "@/types/sheets";
import {
  PersistResult,
  STORAGE_KEY_TOMBSTONES,
  StoredWorkspaceState,
  TOMBSTONE_RETENTION_MS,
  TombstoneRecord,
} from "./sheets-types";

export function isRecordObject(
  candidate: unknown
): candidate is Record<string, unknown> {
  return typeof candidate === "object" && candidate !== null;
}

export function isValidSheetDocument(
  candidate: unknown
): candidate is SheetDocument {
  if (!isRecordObject(candidate)) return false;
  const hasValidTags =
    candidate.tagIds === undefined ||
    (Array.isArray(candidate.tagIds) &&
      candidate.tagIds.every((tagId) => typeof tagId === "string"));
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.content === "string" &&
    typeof candidate.updatedAt === "number" &&
    hasValidTags
  );
}

/* Ein kaputtes `tagIds` darf kein Sheet verschlucken: ungültige Einträge
   fallen weg, der Rest des Sheets bleibt lesbar. */
export function sanitizeSheetTagIds(candidate: unknown): unknown {
  if (!isRecordObject(candidate) || candidate.tagIds === undefined) {
    return candidate;
  }
  const tagIds = Array.isArray(candidate.tagIds)
    ? candidate.tagIds.filter(
        (tagId): tagId is string => typeof tagId === "string"
      )
    : [];
  return { ...candidate, tagIds };
}

export function isValidSheetTag(candidate: unknown): candidate is SheetTag {
  if (!isRecordObject(candidate)) return false;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    candidate.name.trim().length > 0 &&
    isSheetTagColor(candidate.color)
  );
}

export function isValidSheetFolder(
  candidate: unknown
): candidate is SheetFolder {
  if (!isRecordObject(candidate)) return false;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.name === "string" &&
    typeof candidate.createdAt === "number"
  );
}

export function ensureDefaultFolder(
  folders: ReadonlyArray<SheetFolder>
): ReadonlyArray<SheetFolder> {
  if (folders.some((folder) => folder.id === DEFAULT_FOLDER_ID)) {
    return folders;
  }
  return [...DEFAULT_FOLDERS, ...folders];
}

export type WorkspaceLoadIssueReason = "invalid-json" | "invalid-schema";

export interface WorkspaceLoadIssue {
  readonly reason: WorkspaceLoadIssueReason;
  readonly raw: string;
  readonly backupKey: string | null;
}

export interface WorkspaceLoadResult {
  readonly state: StoredWorkspaceState | null;
  readonly issue: WorkspaceLoadIssue | null;
}

function backupRawWorkspace(rawJson: string): string | null {
  if (
    typeof window === "undefined" ||
    !window.localStorage ||
    rawJson.trim().length === 0
  ) {
    return null;
  }
  try {
    const backupKey = `tapy.workspace.corrupted-backup-${Date.now()}`;
    window.localStorage.setItem(backupKey, rawJson);
    return backupKey;
  } catch {
    // Rohdaten bleiben zusätzlich im Speicher für den Download erhalten.
    return null;
  }
}

function buildWorkspaceState(
  parsed: Record<string, unknown>
): StoredWorkspaceState | null {
  if (!Array.isArray(parsed.sheets)) return null;
  const validSheets = parsed.sheets
    .map(sanitizeSheetTagIds)
    .filter(isValidSheetDocument);
  /* Ein leeres Array ist ein gültiger Workspace; waren Einträge da, aber
     keiner lesbar, bleibt es ein Datenfehler. */
  if (validSheets.length === 0 && parsed.sheets.length > 0) return null;

  const rawFolders = Array.isArray(parsed.folders)
    ? parsed.folders.filter(isValidSheetFolder)
    : DEFAULT_FOLDERS;
  const folders = ensureDefaultFolder(rawFolders);
  // 1.0 zeigt nur die Liste: der Umschalter ist entfernt, damit niemand
  // im Gitter festsitzt. Ein gespeichertes "grid" wird beim Laden
  // normalisiert; Zweig und Feld bleiben fuer 1.1 stehen.
  const viewMode: SidebarViewMode = "list";
  const activeId =
    typeof parsed.activeSheetId === "string"
      ? parsed.activeSheetId
      : (validSheets[0]?.id ?? null);
  const rawTabs = Array.isArray(parsed.openTabSheetIds)
    ? (parsed.openTabSheetIds as string[]).filter((id) =>
        validSheets.some((s) => s.id === id && typeof s.deletedAt !== "number")
      )
    : activeId === null
      ? []
      : [activeId];
  const openTabSheetIds =
    rawTabs.length > 0 ? rawTabs : activeId === null ? [] : [activeId];
  const tags = Array.isArray(parsed.tags)
    ? parsed.tags.filter(isValidSheetTag)
    : [];
  const revision =
    typeof parsed.revision === "number" &&
    Number.isFinite(parsed.revision) &&
    parsed.revision > 0
      ? Math.floor(parsed.revision)
      : 0;
  return {
    sheets: validSheets,
    folders,
    activeSheetId: activeId,
    viewMode,
    openTabSheetIds,
    tags,
    revision,
  };
}

/**
 * Lädt den Workspace und meldet einen unlesbaren Stand explizit, statt ihn
 * still wie einen leeren Workspace zu behandeln. Die Rohdaten werden vor dem
 * Return unter einem Zeitstempel-Schlüssel gesichert.
 */
export function parseWorkspaceWithDiagnostics(
  rawJson: string
): WorkspaceLoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (parseError) {
    console.error(
      "[Tapy Storage] Corrupt JSON detected in workspace storage!",
      parseError
    );
    return {
      state: null,
      issue: {
        reason: "invalid-json",
        raw: rawJson,
        backupKey: backupRawWorkspace(rawJson),
      },
    };
  }

  if (!isRecordObject(parsed) || !Array.isArray(parsed.sheets)) {
    console.error("[Tapy Storage] Corrupt workspace schema detected!");
    return {
      state: null,
      issue: {
        reason: "invalid-schema",
        raw: rawJson,
        backupKey: backupRawWorkspace(rawJson),
      },
    };
  }

  const state = buildWorkspaceState(parsed);
  if (state === null) {
    console.error("[Tapy Storage] Corrupt workspace sheets detected!");
    return {
      state: null,
      issue: {
        reason: "invalid-schema",
        raw: rawJson,
        backupKey: backupRawWorkspace(rawJson),
      },
    };
  }
  return { state, issue: null };
}

export function parseWorkspaceWithRecovery(
  rawJson: string
): StoredWorkspaceState | null {
  return parseWorkspaceWithDiagnostics(rawJson).state;
}

export function persistWorkspaceState(
  key: string,
  state: StoredWorkspaceState
): PersistResult {
  if (typeof window === "undefined" || !window.localStorage) {
    return { success: true };
  }

  // Stufe 0: Normaler Schreibversuch
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
    return { success: true };
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" || error.code === 22);
    if (!isQuota) {
      return { success: false };
    }
  }

  // Stufe 1: History auf maximal 3 Snapshots stutzen
  try {
    const stage1: StoredWorkspaceState = {
      ...state,
      sheets: state.sheets.map((sheet) => ({
        ...sheet,
        history: sheet.history ? sheet.history.slice(0, 3) : undefined,
      })),
    };
    window.localStorage.setItem(key, JSON.stringify(stage1));
    return { success: true, prunedState: stage1 };
  } catch {
    // Weiter zu Stufe 2
  }

  // Stufe 2: Historie komplett leeren
  try {
    const stage2: StoredWorkspaceState = {
      ...state,
      sheets: state.sheets.map((sheet) => ({
        ...sheet,
        history: [],
      })),
    };
    window.localStorage.setItem(key, JSON.stringify(stage2));
    return { success: true, prunedState: stage2 };
  } catch {
    console.error("[Tapy Storage] LocalStorage voll. Quota überschritten.");
    return { success: false };
  }
}

/**
 * Liest die Löschmarken mit Zeitstempel. Der Zeitstempel erlaubt dem Merge,
 * eine Löschung gegen eine gleichzeitige Bearbeitung abzuwägen.
 */
export function loadTombstoneRecords(): TombstoneRecord[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_TOMBSTONES);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid: TombstoneRecord[] = [];
    for (const item of parsed) {
      if (
        isRecordObject(item) &&
        typeof item.id === "string" &&
        typeof item.deletedAt === "number" &&
        now - item.deletedAt < TOMBSTONE_RETENTION_MS
      ) {
        valid.push({ id: item.id, deletedAt: item.deletedAt });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function loadTombstones(): Set<string> {
  return new Set(loadTombstoneRecords().map((record) => record.id));
}

export function recordTombstone(sheetId: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const records = new Map(
      loadTombstoneRecords().map((record) => [record.id, record])
    );
    records.set(sheetId, { id: sheetId, deletedAt: Date.now() });
    const serialized = Array.from(records.values()).map((record) => ({
      id: record.id,
      deletedAt: record.deletedAt,
    }));
    window.localStorage.setItem(
      STORAGE_KEY_TOMBSTONES,
      JSON.stringify(serialized)
    );
  } catch {
    // Storage silent fallback
  }
}

/** Schreibt die Löschmarken eines Imports exakt zurück. */
export function replaceTombstoneRecords(
  records: ReadonlyArray<TombstoneRecord>
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_TOMBSTONES,
      JSON.stringify(records)
    );
  } catch {
    // Storage silent fallback
  }
}
