"use client";

import {
  getClientSnapshot,
  commitWorkspaceState,
  subscribeToStore,
  updateSingleSheet,
} from "@/hooks/sheets/sheets-store";
import {
  loadTombstoneRecords,
  replaceTombstoneRecords,
} from "@/hooks/sheets/sheets-storage";
import type { TombstoneRecord } from "@/hooks/sheets/sheets-types";
import {
  NotebookRepository,
  type NotebookAdapter,
  type NotebookRepositoryError,
} from "@/lib/notebook/notebook-adapter";
import {
  parseNotebookManifest,
  writeNotebookManifest,
  type ConflictCopyInfo,
  type NotebookHistoryEntry,
  type NotebookManifest,
} from "@/lib/notebook/notebook-manifest";
import {
  chooseTapyFileName,
  parseTapyFile,
  type TapyNote,
} from "@/lib/notebook/tapy-format";
import {
  NotebookFolderMonitor,
  type NotebookFolderMonitorResult,
} from "@/lib/notebook/tauri-notebook-adapter";
import {
  allowTauriNotebookFolder,
  createTauriNotebookAdapter,
  isTauriNotebookRuntime,
  pickNotebookFolder,
} from "@/lib/notebook/tauri-notebook-adapter";
import {
  createEmptyNotebook,
  runNotebookMigration,
} from "@/lib/notebook/notebook-migration-runner";
import {
  noteFromSheet,
  workspaceFromNotebook,
} from "@/lib/notebook/notebook-workspace";
import {
  getClientSettingsSnapshot,
  updateSettings,
  type TapySettings,
} from "@/lib/settings-store";

export const NOTEBOOK_CONFIG_KEY = "tapy.notebook.config.v1";
export const NOTEBOOK_LOCAL_BACKUP_KEY = "tapy.notebook.local-backup.v1";

export type NotebookSessionPhase =
  "local" | "pending-folder" | "opening" | "active" | "relink" | "unavailable";

export interface NotebookSessionState {
  readonly supported: boolean;
  readonly initialized: boolean;
  readonly phase: NotebookSessionPhase;
  readonly folderPath: string | null;
  readonly folderName: string | null;
  readonly pendingFolderPath: string | null;
  readonly pendingFolderName: string | null;
  readonly pendingHasManifest: boolean | null;
  readonly busy: boolean;
  readonly error: string | null;
  readonly retryable: boolean;
  readonly localBackupAvailable: boolean;
  readonly conflicts: ReadonlyArray<ConflictCopyInfo>;
  readonly lastCheckedAt: number | null;
}

interface NotebookConfig {
  readonly folderPath: string;
  readonly folderName: string;
  readonly activatedAt: number;
  readonly lastOpenedAt: number;
}

interface NotebookLocalBackup {
  readonly version: 1;
  readonly savedAt: number;
  readonly workspace: ReturnType<typeof getClientSnapshot>;
  readonly tombstones: ReadonlyArray<TombstoneRecord>;
  readonly settings: TapySettings;
}

const INITIAL_STATE: NotebookSessionState = {
  supported: false,
  initialized: false,
  phase: "local",
  folderPath: null,
  folderName: null,
  pendingFolderPath: null,
  pendingFolderName: null,
  pendingHasManifest: null,
  busy: false,
  error: null,
  retryable: false,
  localBackupAvailable: false,
  conflicts: [],
  lastCheckedAt: null,
};

let state: NotebookSessionState = INITIAL_STATE;
const listeners = new Set<() => void>();

let initialized = false;
let activeAdapter: NotebookAdapter | null = null;
let activeRepository: NotebookRepository | null = null;
let activeMonitor: NotebookFolderMonitor | null = null;
let unsubscribeStore: (() => void) | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let syncInFlight: Promise<void> | null = null;
let syncAgain = false;
let applyingNotebook = false;
let knownNotes = new Map<string, TapyNote>();
let knownHistoryIds = new Map<string, Set<string>>();
let knownManifest: NotebookManifest | null = null;
let conflictedIds = new Set<string>();
let monitorGeneration = 0;
let pendingMonitorHandling: Promise<void> | null = null;

function emit(next: NotebookSessionState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function patchState(patch: Partial<NotebookSessionState>): void {
  emit({ ...state, ...patch });
}

export function getNotebookSessionSnapshot(): NotebookSessionState {
  return state;
}

export function getNotebookSessionServerSnapshot(): NotebookSessionState {
  return INITIAL_STATE;
}

export function subscribeToNotebookSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function hasWindow(): boolean {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function hasLocalBackup(): boolean {
  if (!hasWindow()) return false;
  try {
    return window.localStorage.getItem(NOTEBOOK_LOCAL_BACKUP_KEY) !== null;
  } catch {
    return false;
  }
}

function folderNameFromPath(path: string): string {
  const parts = path.replace(/\/+$/, "").split("/").filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

function readConfig(): NotebookConfig | null {
  if (!hasWindow()) return null;
  try {
    const raw = window.localStorage.getItem(NOTEBOOK_CONFIG_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as NotebookConfig).folderPath !== "string" ||
      (parsed as NotebookConfig).folderPath.length === 0
    ) {
      return null;
    }
    const config = parsed as NotebookConfig;
    return {
      folderPath: config.folderPath,
      folderName: config.folderName || folderNameFromPath(config.folderPath),
      activatedAt: config.activatedAt || Date.now(),
      lastOpenedAt: config.lastOpenedAt || Date.now(),
    };
  } catch {
    return null;
  }
}

function writeConfig(path: string): void {
  if (!hasWindow()) return;
  const previous = readConfig();
  const config: NotebookConfig = {
    folderPath: path,
    folderName: folderNameFromPath(path),
    activatedAt: previous?.activatedAt ?? Date.now(),
    lastOpenedAt: Date.now(),
  };
  window.localStorage.setItem(NOTEBOOK_CONFIG_KEY, JSON.stringify(config));
}

function clearConfig(): void {
  if (!hasWindow()) return;
  window.localStorage.removeItem(NOTEBOOK_CONFIG_KEY);
}

function getDeviceId(): string {
  if (!hasWindow()) return "device";
  try {
    const existing = window.localStorage.getItem("tapy.notebook.device.v1");
    if (existing) return existing;
    const random =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    const id = `device-${random}`;
    window.localStorage.setItem("tapy.notebook.device.v1", id);
    return id;
  } catch {
    return "device";
  }
}

function isRetryableError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    ((error as { retryable?: unknown }).retryable === true ||
      (error as { code?: unknown }).code === "unavailable")
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function saveLocalBackupSnapshot(): boolean {
  if (!hasWindow()) return false;
  try {
    const backup: NotebookLocalBackup = {
      version: 1,
      savedAt: Date.now(),
      workspace: getClientSnapshot(),
      tombstones: loadTombstoneRecords(),
      settings: getClientSettingsSnapshot(),
    };
    window.localStorage.setItem(
      NOTEBOOK_LOCAL_BACKUP_KEY,
      JSON.stringify(backup)
    );
    patchState({ localBackupAvailable: true });
    return true;
  } catch {
    return false;
  }
}

function readLocalBackup(): NotebookLocalBackup | null {
  if (!hasWindow()) return null;
  try {
    const raw = window.localStorage.getItem(NOTEBOOK_LOCAL_BACKUP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NotebookLocalBackup;
    if (
      parsed.version !== 1 ||
      !parsed.workspace ||
      !Array.isArray(parsed.workspace.sheets)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function stopActiveSession(): void {
  monitorGeneration++;
  activeMonitor?.stop();
  activeMonitor = null;
  unsubscribeStore?.();
  unsubscribeStore = null;
  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  syncInFlight = null;
  syncAgain = false;
  pendingMonitorHandling = null;
  activeAdapter = null;
  activeRepository = null;
  knownNotes = new Map();
  knownHistoryIds = new Map();
  knownManifest = null;
  conflictedIds = new Set();
}

async function readHistories(
  repository: NotebookRepository,
  ids: ReadonlyArray<string>
): Promise<Record<string, ReadonlyArray<NotebookHistoryEntry>>> {
  const output: Record<string, ReadonlyArray<NotebookHistoryEntry>> = {};
  for (const id of ids) {
    try {
      const read = await repository.readHistory(id);
      output[id] = read.entries;
    } catch (error) {
      if (isRetryableError(error)) throw error;
      output[id] = [];
    }
  }
  return output;
}

function recordKnownHistories(
  histories: Record<string, ReadonlyArray<NotebookHistoryEntry>>
): void {
  knownHistoryIds = new Map(
    Object.entries(histories).map(([id, entries]) => [
      id,
      new Set(entries.map((entry) => entry.id)),
    ])
  );
}

async function syncSheetHistory(
  repository: NotebookRepository,
  sheet: ReturnType<typeof getClientSnapshot>["sheets"][number]
): Promise<void> {
  const history = sheet.history ?? [];
  if (history.length === 0) return;
  const known = knownHistoryIds.get(sheet.id) ?? new Set<string>();
  // Workspace history is newest-first; the sidecar is chronological.
  const chronological = [...history].reverse();
  for (const entry of chronological) {
    if (known.has(entry.id)) continue;
    await repository.appendHistory(sheet.id, entry);
    known.add(entry.id);
  }
  knownHistoryIds.set(sheet.id, known);
}

function handleActivationFailure(
  error: NotebookRepositoryError,
  path: string
): void {
  const retryable = error.code === "unavailable";
  const relink =
    error.code === "manifest-unreadable" ||
    error.code === "tombstones-unreadable" ||
    error.code === "read-failed";
  patchState({
    phase: retryable ? "unavailable" : relink ? "relink" : "unavailable",
    busy: false,
    error: error.message,
    retryable,
    folderPath: path,
    folderName: folderNameFromPath(path),
  });
}

async function activateNotebook(
  path: string,
  options: { preserveBackup: boolean }
): Promise<void> {
  patchState({
    busy: true,
    error: null,
    retryable: false,
    phase: state.phase === "active" ? "opening" : "opening",
    folderPath: path,
    folderName: folderNameFromPath(path),
  });
  try {
    await allowTauriNotebookFolder(path);
    const adapter = createTauriNotebookAdapter({ rootPath: path });
    const repository = new NotebookRepository(adapter, {
      deviceId: getDeviceId(),
      now: () => Date.now(),
    });
    const loaded = await repository.loadNotebook();
    if (!loaded.ok) {
      handleActivationFailure(loaded.error, path);
      return;
    }
    if (!options.preserveBackup) {
      if (!saveLocalBackupSnapshot()) {
        patchState({
          busy: false,
          phase: "pending-folder",
          error:
            "Could not save the local backup. The notebook was not opened.",
        });
        return;
      }
    }
    const noteIds = [
      ...loaded.notebook.notes.map((note) => note.id),
      ...loaded.notebook.trashedNotes.map((note) => note.id),
    ];
    const histories = await readHistories(repository, noteIds);
    const previous = getClientSnapshot();
    const nextWorkspace = workspaceFromNotebook(
      loaded.notebook,
      histories,
      previous
    );

    stopActiveSession();
    recordKnownHistories(histories);
    activeAdapter = adapter;
    activeRepository = repository;
    knownManifest = loaded.notebook.manifest;
    knownNotes = new Map(
      [...loaded.notebook.notes, ...loaded.notebook.trashedNotes].map(
        (note) => [note.id, note]
      )
    );
    conflictedIds = new Set(loaded.notebook.conflicts.map((c) => c.sheetId));
    replaceTombstoneRecords(
      loaded.notebook.tombstones.map((tombstone) => ({
        id: tombstone.id,
        deletedAt: tombstone.deletedAt,
      }))
    );
    applyingNotebook = true;
    try {
      commitWorkspaceState(nextWorkspace, { replace: true });
    } finally {
      applyingNotebook = false;
    }
    writeConfig(path);
    const generation = ++monitorGeneration;
    // A separate repository for polling keeps the active repository's
    // baseline intact while local changes are pending. That way the next
    // local save compares against the last synced snapshot and produces a
    // conflict copy instead of silently overwriting an external change.
    const monitorRepository = new NotebookRepository(adapter, {
      deviceId: getDeviceId(),
      now: () => Date.now(),
    });
    const monitor = new NotebookFolderMonitor(monitorRepository, {
      intervalMs: 12_000,
      onResult: (result) => {
        if (generation !== monitorGeneration) return;
        const handled = handleMonitorResult(result);
        pendingMonitorHandling = handled;
        void handled.finally(() => {
          if (pendingMonitorHandling === handled) {
            pendingMonitorHandling = null;
          }
        });
      },
    });
    activeMonitor = monitor;
    monitor.seed(loaded.notebook);
    monitor.start();
    unsubscribeStore = subscribeToStore(() => {
      if (!applyingNotebook) queueNotebookSync();
    });
    patchState({
      phase: "active",
      folderPath: path,
      folderName: folderNameFromPath(path),
      pendingFolderPath: null,
      pendingFolderName: null,
      pendingHasManifest: null,
      busy: false,
      error: null,
      retryable: false,
      conflicts: loaded.notebook.conflicts,
      localBackupAvailable: hasLocalBackup(),
      lastCheckedAt: Date.now(),
    });
  } catch (error) {
    const fallback: NotebookRepositoryError = {
      code: isRetryableError(error) ? "unavailable" : "read-failed",
      message: errorMessage(error),
    };
    handleActivationFailure(fallback, path);
  }
}

async function handleMonitorResult(
  result: NotebookFolderMonitorResult
): Promise<void> {
  if (result.status === "unavailable") {
    patchState({
      phase: "unavailable",
      retryable: true,
      error: result.message ?? "Notebook folder is temporarily unavailable",
    });
    return;
  }
  if (result.status === "error") {
    const relink =
      result.code === "manifest-unreadable" ||
      result.code === "tombstones-unreadable";
    patchState({
      phase: relink ? "relink" : "unavailable",
      retryable: false,
      error: result.message ?? "Notebook folder could not be read",
    });
    return;
  }
  if (state.phase !== "active") {
    patchState({ phase: "active", error: null, retryable: false });
  }
  if (!result.notebook || !activeRepository) {
    patchState({ lastCheckedAt: Date.now() });
    return;
  }
  const conflicts = result.notebook.conflicts;
  patchState({ conflicts, lastCheckedAt: Date.now() });
  if (!result.changed) return;
  if (hasLocalDifferences() || conflictedIds.size > 0) {
    return;
  }
  try {
    await adoptLoadedNotebook();
  } catch (error) {
    patchState({
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

async function adoptLoadedNotebook(): Promise<void> {
  const repository = activeRepository;
  if (!repository) return;
  // Re-read through the active repository so its baseline matches the
  // snapshot we're about to show (the monitor polls with its own repo).
  const refreshed = await repository.loadNotebook();
  if (!refreshed.ok) throw new Error(refreshed.error.message);
  const notebook = refreshed.notebook;
  const noteIds = [
    ...notebook.notes.map((note) => note.id),
    ...notebook.trashedNotes.map((note) => note.id),
  ];
  const histories = await readHistories(repository, noteIds);
  const nextWorkspace = workspaceFromNotebook(
    notebook,
    histories,
    getClientSnapshot()
  );
  recordKnownHistories(histories);
  knownManifest = notebook.manifest;
  knownNotes = new Map(
    [...notebook.notes, ...notebook.trashedNotes].map((note) => [note.id, note])
  );
  conflictedIds = new Set(
    notebook.conflicts.map((conflict) => conflict.sheetId)
  );
  replaceTombstoneRecords(
    notebook.tombstones.map((tombstone) => ({
      id: tombstone.id,
      deletedAt: tombstone.deletedAt,
    }))
  );
  applyingNotebook = true;
  try {
    commitWorkspaceState(nextWorkspace, { replace: true });
  } finally {
    applyingNotebook = false;
  }
  patchState({ conflicts: notebook.conflicts });
}

function notesEquivalent(left: TapyNote, right: TapyNote): boolean {
  return (
    left.id === right.id &&
    left.title === right.title &&
    left.folder === right.folder &&
    left.body === right.body &&
    left.updatedAt === right.updatedAt &&
    left.createdAt === right.createdAt &&
    left.pinned === right.pinned &&
    left.trashed === right.trashed &&
    left.locale === right.locale &&
    JSON.stringify(left.tags) === JSON.stringify(right.tags) &&
    JSON.stringify(left.unknownFrontmatter) ===
      JSON.stringify(right.unknownFrontmatter)
  );
}

function hasLocalDifferences(): boolean {
  const workspace = getClientSnapshot();
  const sheetIds = new Set(workspace.sheets.map((sheet) => sheet.id));
  for (const id of knownNotes.keys()) {
    if (!sheetIds.has(id)) return true;
  }
  for (const sheet of workspace.sheets) {
    const base = knownNotes.get(sheet.id);
    if (!base) return true;
    if (!notesEquivalent(base, noteFromSheet(sheet, base))) return true;
  }
  return false;
}

function queueNotebookSync(): void {
  if (!activeRepository) return;
  if (syncTimer !== null) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    void runNotebookSync();
  }, 300);
}

async function runNotebookSync(): Promise<void> {
  if (!activeRepository) return;
  if (syncInFlight) {
    syncAgain = true;
    return;
  }
  syncInFlight = performNotebookSync()
    .catch((error) => {
      patchState({
        error: errorMessage(error),
        retryable: isRetryableError(error),
      });
    })
    .finally(() => {
      syncInFlight = null;
      if (syncAgain) {
        syncAgain = false;
        queueNotebookSync();
      }
    });
  await syncInFlight;
}

function handleSyncError(error: NotebookRepositoryError): void {
  patchState({
    error: error.message,
    retryable: error.code === "unavailable",
    ...(error.code === "unavailable" ? { phase: "unavailable" as const } : {}),
  });
}

async function refreshConflicts(): Promise<void> {
  if (!activeRepository) return;
  try {
    const conflicts = await activeRepository.listConflicts();
    conflictedIds = new Set(conflicts.map((conflict) => conflict.sheetId));
    patchState({ conflicts });
  } catch (error) {
    patchState({
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

async function findNoteFileInDir(
  directory: string,
  sheetId: string
): Promise<string | null> {
  if (!activeAdapter) return null;
  let entries: Awaited<ReturnType<NotebookAdapter["listDir"]>>;
  try {
    entries = await activeAdapter.listDir(directory);
  } catch (error) {
    if (isRetryableError(error)) throw error;
    return null;
  }
  for (const entry of entries) {
    if (entry.kind !== "file" || !entry.name.endsWith(".tapy")) continue;
    try {
      const parsed = parseTapyFile(await activeAdapter.readFile(entry.path));
      if (parsed.ok && parsed.note.id === sheetId) return entry.path;
    } catch (error) {
      if (isRetryableError(error)) throw error;
    }
  }
  return null;
}

/**
 * The repository saves a note at its baseline path. When a sheet enters or
 * leaves the trash, move the just-saved file between the root and
 * `.tapy/trash/` and refresh the active baseline so the next reload agrees.
 */
async function normalizeTrashLocation(
  sheet: { id: string; title: string },
  trashed: boolean
): Promise<void> {
  const adapter = activeAdapter;
  const repository = activeRepository;
  if (!adapter || !repository) return;
  const targetDir = trashed ? ".tapy/trash" : "";
  const expectedSourceDir = trashed ? "" : ".tapy/trash";
  const fallbackSourceDir = trashed ? ".tapy/trash" : "";
  let source = await findNoteFileInDir(expectedSourceDir, sheet.id);
  if (!source) {
    const alreadyAtTarget = await findNoteFileInDir(targetDir, sheet.id);
    if (alreadyAtTarget) return;
    source = await findNoteFileInDir(fallbackSourceDir, sheet.id);
    if (!source) return;
  }
  const raw = await adapter.readFile(source);
  const targetEntries = await adapter.listDir(targetDir);
  const targetName = chooseTapyFileName(
    sheet.title,
    targetEntries.map((entry) => entry.name)
  );
  const targetPath =
    targetDir === "" ? targetName : `${targetDir}/${targetName}`;
  await adapter.writeFileAtomic(targetPath, raw);
  await adapter.deleteFile(source);
  const refreshed = await repository.loadNotebook();
  if (refreshed.ok) {
    knownNotes = new Map(
      [...refreshed.notebook.notes, ...refreshed.notebook.trashedNotes].map(
        (note) => [note.id, note]
      )
    );
    knownManifest = refreshed.notebook.manifest;
  }
}

function manifestCollectionsEqual(
  manifest: NotebookManifest,
  folders: ReturnType<typeof getClientSnapshot>["folders"],
  tags: ReadonlyArray<unknown> | undefined
): boolean {
  return (
    JSON.stringify(manifest.folders) === JSON.stringify(folders) &&
    JSON.stringify(manifest.tags ?? []) === JSON.stringify(tags ?? [])
  );
}

async function syncManifestIfNeeded(): Promise<void> {
  if (!activeAdapter || !knownManifest) return;
  const workspace = getClientSnapshot();
  if (
    manifestCollectionsEqual(knownManifest, workspace.folders, workspace.tags)
  ) {
    return;
  }
  const next: NotebookManifest = {
    ...knownManifest,
    folders: workspace.folders.map((folder) => ({ ...folder })),
    tags: (workspace.tags ?? []).map((tag) => ({ ...tag })),
    updatedAt: Date.now(),
  };
  await writeNotebookManifest(activeAdapter, next);
  knownManifest = next;
}

async function performNotebookSync(): Promise<void> {
  const repository = activeRepository;
  if (!repository) return;
  await syncManifestIfNeeded();
  const workspace = getClientSnapshot();
  const sheetsById = new Map(
    workspace.sheets.map((sheet) => [sheet.id, sheet])
  );
  let conflictChanged = false;

  for (const id of [...knownNotes.keys()]) {
    if (sheetsById.has(id)) continue;
    if (conflictedIds.has(id)) continue;
    const deleted = await repository.deleteSheet(id);
    if (deleted.status === "deleted" || deleted.status === "not-found") {
      knownNotes.delete(id);
      conflictedIds.delete(id);
    } else if (deleted.status === "conflict") {
      conflictedIds.add(id);
      conflictChanged = true;
    } else {
      handleSyncError(deleted.error);
    }
  }

  for (const sheet of workspace.sheets) {
    if (!activeRepository || conflictedIds.has(sheet.id)) continue;
    const base = knownNotes.get(sheet.id);
    const desired = noteFromSheet(sheet, base);
    if (!base) {
      const saved = await repository.saveSheet(desired);
      if (saved.status === "saved") {
        knownNotes.set(sheet.id, saved.note);
        await syncSheetHistory(repository, sheet);
      } else if (saved.status === "conflict") {
        conflictedIds.add(sheet.id);
        conflictChanged = true;
      } else handleSyncError(saved.error);
      continue;
    }
    if (notesEquivalent(base, desired)) {
      await syncSheetHistory(repository, sheet);
      continue;
    }

    let sheetSaved = false;
    if (base.title !== desired.title) {
      const renamed = await repository.renameSheet(
        sheet.id,
        desired.title,
        desired.updatedAt
      );
      if (renamed.status === "saved") {
        knownNotes.set(sheet.id, renamed.note);
        sheetSaved = true;
      } else if (renamed.status === "conflict") {
        conflictedIds.add(sheet.id);
        conflictChanged = true;
        continue;
      } else {
        handleSyncError(renamed.error);
        continue;
      }
    }
    const current = knownNotes.get(sheet.id);
    if (current && !notesEquivalent(current, desired)) {
      const saved = await repository.saveSheet(desired);
      if (saved.status === "saved") {
        knownNotes.set(sheet.id, saved.note);
        sheetSaved = true;
      } else if (saved.status === "conflict") {
        conflictedIds.add(sheet.id);
        conflictChanged = true;
        continue;
      } else handleSyncError(saved.error);
    }
    if (sheetSaved) {
      if (base.trashed !== desired.trashed) {
        await normalizeTrashLocation(
          { id: sheet.id, title: desired.title },
          desired.trashed
        );
      }
      await syncSheetHistory(repository, sheet);
    }
  }
  if (conflictChanged) await refreshConflicts();
}

/** Initializes the session (idempotent): reopens the persisted folder on Tauri launch. */
export async function initializeNotebookSession(): Promise<void> {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  const supported = isTauriNotebookRuntime();
  patchState({
    supported,
    initialized: true,
    localBackupAvailable: hasLocalBackup(),
  });
  if (!supported) return;
  const config = readConfig();
  if (!config) return;
  patchState({
    phase: "opening",
    folderPath: config.folderPath,
    folderName: config.folderName,
    busy: true,
  });
  await activateNotebook(config.folderPath, { preserveBackup: true });
}

export async function chooseNotebookFolder(
  options: {
    readonly openExisting?: boolean;
    readonly title?: string;
  } = {}
): Promise<void> {
  if (!state.supported || state.busy) return;
  patchState({ busy: true, error: null, retryable: false });
  try {
    const path = await pickNotebookFolder({
      title: options.title ?? "Choose Notebook Folder",
    });
    if (!path) {
      patchState({ busy: false });
      return;
    }
    await allowTauriNotebookFolder(path);
    const adapter = createTauriNotebookAdapter({ rootPath: path });
    const stat = await adapter.stat("");
    if (!stat || stat.kind !== "directory") {
      patchState({
        busy: false,
        error: "The selected path is not a folder.",
        retryable: false,
      });
      return;
    }
    const hasManifest = await adapter.exists(".tapy/notebook.json");
    if (options.openExisting && hasManifest) {
      await activateNotebook(path, { preserveBackup: true });
      return;
    }
    patchState({
      phase: "pending-folder",
      pendingFolderPath: path,
      pendingFolderName: folderNameFromPath(path),
      pendingHasManifest: hasManifest,
      busy: false,
      error: null,
      retryable: false,
    });
  } catch (error) {
    patchState({
      busy: false,
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

export async function openPendingNotebook(): Promise<void> {
  const path = state.pendingFolderPath;
  if (!path || state.busy || state.pendingHasManifest !== true) return;
  await activateNotebook(path, { preserveBackup: false });
}

export async function migrateWorkspaceToPendingFolder(): Promise<void> {
  const path = state.pendingFolderPath;
  if (!path || state.busy || state.pendingHasManifest === true) return;
  patchState({ busy: true, error: null, retryable: false });
  try {
    await allowTauriNotebookFolder(path);
    const adapter = createTauriNotebookAdapter({ rootPath: path });
    const legacyTombstones = loadTombstoneRecords();
    const result = await runNotebookMigration({
      adapter,
      workspace: getClientSnapshot(),
      settings: getClientSettingsSnapshot(),
      tombstones: legacyTombstones,
      notebookName: folderNameFromPath(path),
      now: Date.now(),
    });
    if (!result.ok) {
      patchState({
        busy: false,
        phase: "pending-folder",
        error: result.error,
        retryable: false,
      });
      return;
    }
    if (!saveLocalBackupSnapshot()) {
      patchState({
        busy: false,
        phase: "pending-folder",
        pendingHasManifest: true,
        error:
          "Migration wrote the notebook, but the local backup could not be saved. Nothing was switched.",
      });
      return;
    }
    await activateNotebook(path, { preserveBackup: true });
  } catch (error) {
    patchState({
      busy: false,
      phase: "pending-folder",
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

export async function createEmptyNotebookInPendingFolder(): Promise<void> {
  const path = state.pendingFolderPath;
  if (!path || state.busy || state.pendingHasManifest === true) return;
  patchState({ busy: true, error: null, retryable: false });
  try {
    await allowTauriNotebookFolder(path);
    const adapter = createTauriNotebookAdapter({ rootPath: path });
    const result = await createEmptyNotebook({
      adapter,
      settings: getClientSettingsSnapshot(),
      notebookName: folderNameFromPath(path),
      now: Date.now(),
    });
    if (!result.ok) {
      patchState({
        busy: false,
        phase: "pending-folder",
        error: result.error,
        retryable: false,
      });
      return;
    }
    if (!saveLocalBackupSnapshot()) {
      patchState({
        busy: false,
        phase: "pending-folder",
        pendingHasManifest: true,
        error:
          "The notebook was created, but the local backup could not be saved. Nothing was switched.",
      });
      return;
    }
    await activateNotebook(path, { preserveBackup: true });
  } catch (error) {
    patchState({
      busy: false,
      phase: "pending-folder",
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

export async function retryActiveNotebook(): Promise<void> {
  const path = state.folderPath;
  if (!path || state.busy) return;
  await activateNotebook(path, { preserveBackup: true });
}

export async function checkNotebookNow(): Promise<void> {
  if (state.busy) return;
  if (activeMonitor) {
    await activeMonitor.poll();
    if (pendingMonitorHandling) await pendingMonitorHandling;
    return;
  }
  if (state.folderPath) await retryActiveNotebook();
}

export function switchToLocalStorage(): void {
  stopActiveSession();
  clearConfig();
  patchState({
    phase: "local",
    folderPath: null,
    folderName: null,
    pendingFolderPath: null,
    pendingFolderName: null,
    pendingHasManifest: null,
    busy: false,
    error: null,
    retryable: false,
    conflicts: [],
    lastCheckedAt: null,
  });
}

export function restoreLocalBackup(): boolean {
  const backup = readLocalBackup();
  if (!backup) return false;
  stopActiveSession();
  clearConfig();
  applyingNotebook = true;
  try {
    replaceTombstoneRecords(backup.tombstones);
    updateSettings(backup.settings);
    commitWorkspaceState(backup.workspace, { replace: true });
  } finally {
    applyingNotebook = false;
  }
  patchState({
    phase: "local",
    folderPath: null,
    folderName: null,
    pendingFolderPath: null,
    pendingFolderName: null,
    pendingHasManifest: null,
    busy: false,
    error: null,
    retryable: false,
    conflicts: [],
  });
  return true;
}

export function clearLocalBackup(): void {
  if (!hasWindow()) return;
  try {
    window.localStorage.removeItem(NOTEBOOK_LOCAL_BACKUP_KEY);
  } catch {
    // ignore storage errors; UI keeps the flag truthful below.
  }
  patchState({ localBackupAvailable: hasLocalBackup() });
}

export async function previewNotebookConflict(
  conflictPath: string
): Promise<{ ok: true; note: TapyNote } | { ok: false; error: string }> {
  if (!activeAdapter) return { ok: false, error: "No active notebook" };
  try {
    const raw = await activeAdapter.readFile(conflictPath);
    const parsed = parseTapyFile(raw);
    if (!parsed.ok) return { ok: false, error: parsed.error.message };
    return { ok: true, note: parsed.note };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

async function archiveConflictFile(conflictPath: string): Promise<void> {
  if (!activeAdapter) throw new Error("No active notebook");
  const raw = await activeAdapter.readFile(conflictPath);
  const fileName = conflictPath.slice(conflictPath.lastIndexOf("/") + 1);
  let archivePath = `.tapy/conflicts/archive/${fileName}`;
  let counter = 2;
  while (await activeAdapter.exists(archivePath)) {
    archivePath = `.tapy/conflicts/archive/${fileName.replace(
      /\.tapy$/,
      ""
    )}-${counter}.tapy`;
    counter++;
  }
  await activeAdapter.writeFileAtomic(archivePath, raw);
  await activeAdapter.deleteFile(conflictPath);
}

export async function archiveNotebookConflict(
  conflictPath: string
): Promise<boolean> {
  if (!activeAdapter || !activeRepository) return false;
  try {
    await archiveConflictFile(conflictPath);
    // Archiving only dismisses the copy; it does not pick a winner or refresh
    // the baseline. A later local edit still sees the external change and
    // creates a fresh conflict copy instead of overwriting it silently.
    await refreshConflicts();
    return true;
  } catch (error) {
    patchState({
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
    return false;
  }
}

async function reloadKnownNotes(): Promise<void> {
  if (!activeRepository) return;
  const loaded = await activeRepository.loadNotebook();
  if (!loaded.ok) throw new Error(loaded.error.message);
  knownNotes = new Map(
    [...loaded.notebook.notes, ...loaded.notebook.trashedNotes].map((note) => [
      note.id,
      note,
    ])
  );
}

export async function keepMineForConflict(
  sheetId: string,
  conflictPath: string
): Promise<boolean> {
  const repository = activeRepository;
  if (!repository) return false;
  const sheet = getClientSnapshot().sheets.find((item) => item.id === sheetId);
  if (!sheet) return false;
  try {
    await reloadKnownNotes();
    const desired = noteFromSheet(sheet, knownNotes.get(sheetId));
    const saved = await repository.saveSheet(desired);
    if (saved.status !== "saved") {
      throw new Error(
        saved.status === "error"
          ? saved.error.message
          : "The notebook changed again"
      );
    }
    knownNotes.set(sheetId, saved.note);
    await syncSheetHistory(repository, sheet);
    await archiveConflictFile(conflictPath);
    conflictedIds.delete(sheetId);
    await refreshConflicts();
    return true;
  } catch (error) {
    patchState({
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
    return false;
  }
}

export async function applyConflictCopy(
  sheetId: string,
  conflictPath: string
): Promise<boolean> {
  const repository = activeRepository;
  const adapter = activeAdapter;
  if (!repository || !adapter) return false;
  try {
    const raw = await adapter.readFile(conflictPath);
    const parsed = parseTapyFile(raw);
    if (!parsed.ok) throw new Error(parsed.error.message);
    const conflictNote = parsed.note;
    await reloadKnownNotes();
    const saved = await repository.saveSheet(conflictNote);
    if (saved.status !== "saved") {
      throw new Error(
        saved.status === "error"
          ? saved.error.message
          : "The notebook changed again"
      );
    }
    const deletedAt = conflictNote.trashed
      ? typeof conflictNote.unknownFrontmatter.deletedAt === "number"
        ? (conflictNote.unknownFrontmatter.deletedAt as number)
        : conflictNote.updatedAt
      : null;
    applyingNotebook = true;
    try {
      updateSingleSheet(sheetId, (sheet) => ({
        ...sheet,
        title: conflictNote.title,
        content: conflictNote.body,
        updatedAt: conflictNote.updatedAt,
        folderId: conflictNote.folder,
        tagIds: [...conflictNote.tags],
        isFavorite: conflictNote.pinned,
        deletedAt,
      }));
    } finally {
      applyingNotebook = false;
    }
    knownNotes.set(sheetId, saved.note);
    await archiveConflictFile(conflictPath);
    conflictedIds.delete(sheetId);
    await refreshConflicts();
    return true;
  } catch (error) {
    patchState({
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
    return false;
  }
}

export function getNotebookFolderName(path: string): string {
  return folderNameFromPath(path);
}
