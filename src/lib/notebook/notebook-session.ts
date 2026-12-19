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
  type LoadedNotebook,
  type NotebookAdapter,
  type NotebookRepositoryError,
} from "@/lib/notebook/notebook-adapter";
import {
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
} from "@/lib/notebook/notebook-folder-monitor";
import {
  allowTauriNotebookFolder,
  createTauriNotebookAdapter,
  pickNotebookFolder,
} from "@/lib/notebook/tauri-notebook-adapter";
import {
  createFsaNotebookAdapter,
  forgetPersistedFsaNotebookHandle,
  loadPersistedFsaNotebookHandle,
  persistFsaNotebookHandle,
  pickFsaNotebookFolder,
  queryFsaPermission,
  requestFsaPermission,
  type FsaDirectoryHandleLike,
} from "@/lib/notebook/fsa-notebook-adapter";
import {
  createIndexedDbNotebookAdapter,
  hasIndexedDbNotebook,
  replaceIndexedDbNotebook,
} from "@/lib/notebook/web-fallback-notebook";
import {
  detectNotebookRuntimeCapabilities,
  type NotebookRuntimeKind,
} from "@/lib/notebook/notebook-runtime";
import {
  buildNotebookZipFileName,
  exportNotebookZip,
  parseNotebookZip,
} from "@/lib/notebook/notebook-zip";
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

export type NotebookBackendKind = "tauri" | "fsa" | "indexeddb";
export type NotebookRuntimeState = "unknown" | NotebookRuntimeKind;

export type NotebookSessionPhase =
  | "local"
  | "pending-folder"
  | "opening"
  | "active"
  | "relink"
  | "reconnect"
  | "unavailable";

export interface NotebookSessionState {
  /** Web runtime capability (Tauri / File System Access / IndexedDB fallback). */
  readonly runtime: NotebookRuntimeState;
  readonly supported: boolean;
  readonly initialized: boolean;
  readonly phase: NotebookSessionPhase;
  /** Storage actually backing the active or recovering notebook. */
  readonly backend: NotebookBackendKind | null;
  readonly folderPath: string | null;
  readonly folderName: string | null;
  readonly pendingFolderPath: string | null;
  readonly pendingFolderName: string | null;
  readonly pendingBackend: NotebookBackendKind | null;
  readonly pendingHasManifest: boolean | null;
  readonly browserNotebookAvailable: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly retryable: boolean;
  readonly localBackupAvailable: boolean;
  readonly conflicts: ReadonlyArray<ConflictCopyInfo>;
  readonly lastCheckedAt: number | null;
}

interface NotebookConfig {
  readonly kind: NotebookBackendKind;
  readonly folderPath?: string;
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
  runtime: "unknown",
  supported: false,
  initialized: false,
  phase: "local",
  backend: null,
  folderPath: null,
  folderName: null,
  pendingFolderPath: null,
  pendingFolderName: null,
  pendingBackend: null,
  pendingHasManifest: null,
  browserNotebookAvailable: false,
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
let activeBackend: NotebookBackendKind | null = null;
let currentFsaHandle: FsaDirectoryHandleLike | null = null;
let pendingTauriPath: string | null = null;
let pendingFsaHandle: FsaDirectoryHandleLike | null = null;
let fsaFocusListenerInstalled = false;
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
    const parsed = JSON.parse(raw) as Partial<NotebookConfig> & {
      kind?: unknown;
    };
    if (typeof parsed !== "object" || parsed === null) return null;
    const legacyPath =
      typeof parsed.folderPath === "string" && parsed.folderPath.length > 0
        ? parsed.folderPath
        : null;
    const rawKind = parsed.kind;
    const kind: NotebookBackendKind | null =
      rawKind === "tauri" || rawKind === "fsa" || rawKind === "indexeddb"
        ? rawKind
        : legacyPath
          ? "tauri"
          : null;
    if (!kind) return null;
    if (kind === "tauri" && !legacyPath) return null;
    const folderName =
      typeof parsed.folderName === "string" && parsed.folderName.length > 0
        ? parsed.folderName
        : kind === "tauri" && legacyPath
          ? folderNameFromPath(legacyPath)
          : kind === "indexeddb"
            ? "Browser Notebook"
            : "";
    if (!folderName) return null;
    return {
      kind,
      ...(kind === "tauri" && legacyPath ? { folderPath: legacyPath } : {}),
      folderName,
      activatedAt:
        typeof parsed.activatedAt === "number"
          ? parsed.activatedAt
          : Date.now(),
      lastOpenedAt:
        typeof parsed.lastOpenedAt === "number"
          ? parsed.lastOpenedAt
          : Date.now(),
    };
  } catch {
    return null;
  }
}

function writeConfig(config: {
  readonly kind: NotebookBackendKind;
  readonly folderPath?: string | null;
  readonly folderName: string;
}): void {
  if (!hasWindow()) return;
  const previous = readConfig();
  const next: NotebookConfig = {
    kind: config.kind,
    ...(config.kind === "tauri" && config.folderPath
      ? { folderPath: config.folderPath }
      : {}),
    folderName: config.folderName,
    activatedAt: previous?.activatedAt ?? Date.now(),
    lastOpenedAt: Date.now(),
  };
  window.localStorage.setItem(NOTEBOOK_CONFIG_KEY, JSON.stringify(next));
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
  // First backup wins: opening/migrating/importing later never overwrites the
  // pre-migration local snapshot. Only an explicit Clear Local Backup removes
  // it, after which a later switch may capture a fresh snapshot.
  if (hasLocalBackup()) {
    patchState({ localBackupAvailable: true });
    return true;
  }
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
  activeBackend = null;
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

interface NotebookActivationSource {
  readonly backend: NotebookBackendKind;
  readonly adapter: NotebookAdapter;
  readonly folderName: string;
  readonly folderPath: string | null;
  readonly fsaHandle?: FsaDirectoryHandleLike;
}

function handleActivationFailure(
  error: NotebookRepositoryError,
  source: Pick<
    NotebookActivationSource,
    "backend" | "folderName" | "folderPath" | "fsaHandle"
  >
): void {
  const retryable = error.code === "unavailable";
  const relink =
    error.code === "manifest-unreadable" ||
    error.code === "tombstones-unreadable" ||
    error.code === "read-failed";
  let phase: NotebookSessionPhase = "unavailable";
  if (retryable) phase = source.backend === "fsa" ? "reconnect" : "unavailable";
  else if (relink && source.backend !== "indexeddb") phase = "relink";
  if (source.backend === "fsa" && source.fsaHandle) {
    currentFsaHandle = source.fsaHandle;
  }
  patchState({
    phase,
    busy: false,
    error: error.message,
    retryable,
    backend: source.backend,
    folderPath: source.folderPath,
    folderName: source.folderName,
  });
}

function startActiveMonitor(
  adapter: NotebookAdapter,
  seedNotebook: LoadedNotebook
): void {
  const generation = ++monitorGeneration;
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
  monitor.seed(seedNotebook);
  monitor.start();
}

async function activateSource(
  source: NotebookActivationSource,
  options: { preserveBackup: boolean }
): Promise<void> {
  patchState({
    busy: true,
    error: null,
    retryable: false,
    phase: "opening",
    backend: source.backend,
    folderPath: source.folderPath,
    folderName: source.folderName,
  });
  try {
    const repository = new NotebookRepository(source.adapter, {
      deviceId: getDeviceId(),
      now: () => Date.now(),
    });
    const loaded = await repository.loadNotebook();
    if (!loaded.ok) {
      handleActivationFailure(loaded.error, source);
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

    if (source.backend === "fsa" && source.fsaHandle) {
      await persistFsaNotebookHandle(source.fsaHandle);
    }

    stopActiveSession();
    recordKnownHistories(histories);
    activeAdapter = source.adapter;
    activeRepository = repository;
    activeBackend = source.backend;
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
    if (source.backend === "fsa" && source.fsaHandle) {
      currentFsaHandle = source.fsaHandle;
    }
    writeConfig({
      kind: source.backend,
      folderPath: source.folderPath,
      folderName: source.folderName,
    });
    pendingTauriPath = null;
    pendingFsaHandle = null;
    startActiveMonitor(source.adapter, loaded.notebook);
    unsubscribeStore = subscribeToStore(() => {
      if (!applyingNotebook) queueNotebookSync();
    });
    patchState({
      phase: "active",
      backend: source.backend,
      folderPath: source.folderPath,
      folderName: source.folderName,
      pendingFolderPath: null,
      pendingFolderName: null,
      pendingBackend: null,
      pendingHasManifest: null,
      busy: false,
      error: null,
      retryable: false,
      conflicts: loaded.notebook.conflicts,
      localBackupAvailable: hasLocalBackup(),
      browserNotebookAvailable:
        source.backend === "indexeddb" ? true : state.browserNotebookAvailable,
      lastCheckedAt: Date.now(),
    });
  } catch (error) {
    handleActivationFailure(
      {
        code: isRetryableError(error) ? "unavailable" : "read-failed",
        message: errorMessage(error),
      },
      source
    );
  }
}

async function activateTauriPath(
  path: string,
  options: { preserveBackup: boolean }
): Promise<void> {
  try {
    await allowTauriNotebookFolder(path);
    const adapter = createTauriNotebookAdapter({ rootPath: path });
    await activateSource(
      {
        backend: "tauri",
        adapter,
        folderName: folderNameFromPath(path),
        folderPath: path,
      },
      options
    );
  } catch (error) {
    patchState({
      phase: isRetryableError(error) ? "unavailable" : "relink",
      busy: false,
      error: errorMessage(error),
      retryable: isRetryableError(error),
      backend: "tauri",
      folderPath: path,
      folderName: folderNameFromPath(path),
    });
  }
}

async function activateFsaHandle(
  handle: FsaDirectoryHandleLike,
  options: { preserveBackup: boolean }
): Promise<void> {
  const folderName = handle.name || state.folderName || "Notebook";
  currentFsaHandle = handle;
  const permission = await queryFsaPermission(handle);
  if (permission !== "granted") {
    enterFsaReconnect(handle);
    return;
  }
  const adapter = createFsaNotebookAdapter({ rootHandle: handle });
  await activateSource(
    {
      backend: "fsa",
      adapter,
      folderName,
      folderPath: null,
      fsaHandle: handle,
    },
    options
  );
}

async function activateIndexedDb(options: {
  preserveBackup: boolean;
}): Promise<void> {
  await activateSource(
    {
      backend: "indexeddb",
      adapter: createIndexedDbNotebookAdapter(),
      folderName: "Browser Notebook",
      folderPath: null,
    },
    options
  );
}

/**
 * Permission was lost or a reload needs a new grant. Keep the current
 * workspace/local edits intact, pause polling, and show the reconnect banner.
 */
function enterFsaReconnect(
  handle: FsaDirectoryHandleLike | null,
  message: string | null = null
): void {
  if (handle) currentFsaHandle = handle;
  monitorGeneration++;
  activeMonitor?.stop();
  activeMonitor = null;
  pendingMonitorHandling = null;
  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  patchState({
    phase: "reconnect",
    backend: "fsa",
    folderPath: null,
    folderName: handle?.name || state.folderName || "Notebook",
    retryable: true,
    error: message,
    busy: false,
  });
}

async function handleMonitorResult(
  result: NotebookFolderMonitorResult
): Promise<void> {
  // Reconnect invalidates the monitor generation and pauses polling; a poll
  // that was already in flight must not flip the reconnect banner back.
  if (state.phase === "reconnect") return;
  if (result.status === "unavailable") {
    if (state.backend === "fsa") {
      enterFsaReconnect(
        currentFsaHandle,
        result.message ?? "Folder permission is required to reconnect."
      );
      return;
    }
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
      phase: relink && state.backend !== "indexeddb" ? "relink" : "unavailable",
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
  if (!activeRepository || state.phase === "reconnect") return;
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
  if (error.code === "unavailable" && state.backend === "fsa") {
    enterFsaReconnect(currentFsaHandle, error.message);
    return;
  }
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

interface PendingNotebookSource {
  readonly backend: "tauri" | "fsa";
  readonly adapter: NotebookAdapter;
  readonly folderName: string;
  readonly folderPath: string | null;
  readonly fsaHandle?: FsaDirectoryHandleLike;
}

async function resolvePendingSource(): Promise<PendingNotebookSource> {
  if (state.pendingBackend === "fsa" && pendingFsaHandle) {
    return {
      backend: "fsa",
      adapter: createFsaNotebookAdapter({ rootHandle: pendingFsaHandle }),
      folderName:
        pendingFsaHandle.name || state.pendingFolderName || "Notebook",
      folderPath: null,
      fsaHandle: pendingFsaHandle,
    };
  }
  const path = pendingTauriPath ?? state.pendingFolderPath;
  if (!path) throw new Error("No Notebook folder is selected.");
  await allowTauriNotebookFolder(path);
  return {
    backend: "tauri",
    adapter: createTauriNotebookAdapter({ rootPath: path }),
    folderName: folderNameFromPath(path),
    folderPath: path,
  };
}

async function activatePendingSource(
  source: PendingNotebookSource,
  options: { preserveBackup: boolean }
): Promise<void> {
  if (source.backend === "fsa" && source.fsaHandle) {
    await activateFsaHandle(source.fsaHandle, options);
  } else if (source.folderPath) {
    await activateTauriPath(source.folderPath, options);
  }
}

async function refreshBrowserNotebookAvailability(): Promise<void> {
  if (state.runtime === "tauri" || typeof window === "undefined") return;
  try {
    const available = await hasIndexedDbNotebook();
    patchState({ browserNotebookAvailable: available });
  } catch {
    patchState({ browserNotebookAvailable: false });
  }
}

function installFsaFocusListener(): void {
  if (fsaFocusListenerInstalled || typeof window === "undefined") return;
  fsaFocusListenerInstalled = true;
  window.addEventListener("focus", () => {
    if (state.backend !== "fsa" || state.busy || !currentFsaHandle) return;
    if (state.phase !== "active" && state.phase !== "unavailable") return;
    const handle = currentFsaHandle;
    void (async () => {
      const permission = await queryFsaPermission(handle);
      if (permission !== "granted" && state.backend === "fsa") {
        enterFsaReconnect(handle);
      }
    })();
  });
}

async function restoreFsaFromConfig(config: NotebookConfig): Promise<void> {
  patchState({
    phase: "opening",
    backend: "fsa",
    folderPath: null,
    folderName: config.folderName,
    busy: true,
    error: null,
    retryable: false,
  });
  const handle = await loadPersistedFsaNotebookHandle();
  if (!handle) {
    patchState({
      phase: "relink",
      backend: "fsa",
      folderPath: null,
      folderName: config.folderName,
      busy: false,
      error: "The saved folder handle is missing. Re-link the folder.",
      retryable: false,
    });
    return;
  }
  currentFsaHandle = handle;
  const permission = await queryFsaPermission(handle);
  if (permission !== "granted") {
    patchState({
      phase: "reconnect",
      backend: "fsa",
      folderPath: null,
      folderName: handle.name || config.folderName,
      busy: false,
      error: null,
      retryable: true,
    });
    return;
  }
  await activateFsaHandle(handle, { preserveBackup: true });
}

/** Initializes the session (idempotent): picks the runtime and reopens stored data. */
export async function initializeNotebookSession(): Promise<void> {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  const runtime = detectNotebookRuntimeCapabilities().kind;
  patchState({
    runtime,
    supported: true,
    initialized: true,
    localBackupAvailable: hasLocalBackup(),
  });
  if (runtime === "tauri") {
    const config = readConfig();
    if (!config || config.kind !== "tauri" || !config.folderPath) return;
    patchState({
      phase: "opening",
      backend: "tauri",
      folderPath: config.folderPath,
      folderName: config.folderName,
      busy: true,
    });
    await activateTauriPath(config.folderPath, { preserveBackup: true });
    return;
  }

  installFsaFocusListener();
  await refreshBrowserNotebookAvailability();
  const config = readConfig();
  if (!config) return;
  if (config.kind === "indexeddb") {
    if (await hasIndexedDbNotebook()) {
      await activateIndexedDb({ preserveBackup: true });
    } else {
      clearConfig();
      patchState({ phase: "local" });
    }
    return;
  }
  if (runtime === "fsa" && config.kind === "fsa") {
    await restoreFsaFromConfig(config);
  }
}

export async function chooseNotebookFolder(
  options: {
    readonly openExisting?: boolean;
    readonly title?: string;
  } = {}
): Promise<void> {
  if (!state.supported || state.busy || state.runtime === "indexeddb") return;
  patchState({ busy: true, error: null, retryable: false });
  try {
    if (state.runtime === "tauri") {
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
        pendingTauriPath = path;
        await activateTauriPath(path, { preserveBackup: true });
        return;
      }
      pendingTauriPath = path;
      pendingFsaHandle = null;
      patchState({
        phase: "pending-folder",
        pendingBackend: "tauri",
        pendingFolderPath: path,
        pendingFolderName: folderNameFromPath(path),
        pendingHasManifest: hasManifest,
        busy: false,
        error: null,
        retryable: false,
      });
      return;
    }

    const handle = await pickFsaNotebookFolder({ id: "tapy-notebook" });
    if (!handle) {
      patchState({ busy: false });
      return;
    }
    const adapter = createFsaNotebookAdapter({ rootHandle: handle });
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
      pendingFsaHandle = handle;
      await activateFsaHandle(handle, { preserveBackup: true });
      return;
    }
    pendingFsaHandle = handle;
    pendingTauriPath = null;
    patchState({
      phase: "pending-folder",
      pendingBackend: "fsa",
      pendingFolderPath: null,
      pendingFolderName: handle.name || "Notebook",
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
  if (state.busy || state.phase !== "pending-folder") return;
  if (state.pendingHasManifest !== true) return;
  const source = await resolvePendingSource();
  await activatePendingSource(source, { preserveBackup: false });
}

async function runPendingNotebookSetup(
  mode: "migrate" | "create"
): Promise<void> {
  if (
    state.busy ||
    state.phase !== "pending-folder" ||
    state.pendingHasManifest === true
  ) {
    return;
  }
  patchState({ busy: true, error: null, retryable: false });
  try {
    const source = await resolvePendingSource();
    const result =
      mode === "migrate"
        ? await runNotebookMigration({
            adapter: source.adapter,
            workspace: getClientSnapshot(),
            settings: getClientSettingsSnapshot(),
            tombstones: loadTombstoneRecords(),
            notebookName: source.folderName,
            now: Date.now(),
          })
        : await createEmptyNotebook({
            adapter: source.adapter,
            settings: getClientSettingsSnapshot(),
            notebookName: source.folderName,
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
        error: `${
          mode === "migrate"
            ? "Migration wrote the notebook"
            : "The notebook was created"
        }, but the local backup could not be saved. Nothing was switched.`,
      });
      return;
    }
    await activatePendingSource(source, { preserveBackup: true });
  } catch (error) {
    patchState({
      busy: false,
      phase: "pending-folder",
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

export async function migrateWorkspaceToPendingFolder(): Promise<void> {
  await runPendingNotebookSetup("migrate");
}

export async function createEmptyNotebookInPendingFolder(): Promise<void> {
  await runPendingNotebookSetup("create");
}

async function runBrowserNotebookSetup(
  mode: "migrate" | "create"
): Promise<void> {
  if (state.busy || state.runtime === "tauri") return;
  patchState({ busy: true, error: null, retryable: false });
  try {
    const adapter = createIndexedDbNotebookAdapter();
    const result =
      mode === "migrate"
        ? await runNotebookMigration({
            adapter,
            workspace: getClientSnapshot(),
            settings: getClientSettingsSnapshot(),
            tombstones: loadTombstoneRecords(),
            notebookName: "Browser Notebook",
            now: Date.now(),
          })
        : await createEmptyNotebook({
            adapter,
            settings: getClientSettingsSnapshot(),
            notebookName: "Browser Notebook",
            now: Date.now(),
          });
    if (!result.ok) {
      patchState({ busy: false, error: result.error, retryable: false });
      return;
    }
    if (!saveLocalBackupSnapshot()) {
      patchState({
        busy: false,
        error:
          "The browser notebook was created, but the local backup could not be saved. Nothing was switched.",
      });
      return;
    }
    await activateIndexedDb({ preserveBackup: true });
  } catch (error) {
    patchState({
      busy: false,
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

export async function migrateWorkspaceToBrowserStorage(): Promise<void> {
  await runBrowserNotebookSetup("migrate");
}

export async function createEmptyBrowserNotebook(): Promise<void> {
  await runBrowserNotebookSetup("create");
}

export async function openBrowserNotebook(): Promise<void> {
  if (state.busy || state.runtime === "tauri") return;
  patchState({ busy: true, error: null, retryable: false });
  try {
    if (!(await hasIndexedDbNotebook())) {
      patchState({
        busy: false,
        error: "No browser-stored notebook was found.",
        retryable: false,
      });
      return;
    }
    await activateIndexedDb({ preserveBackup: false });
  } catch (error) {
    patchState({
      busy: false,
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
  }
}

async function resumeReconnectedFsaSession(
  handle: FsaDirectoryHandleLike
): Promise<void> {
  const adapter = activeAdapter;
  if (!adapter || !activeRepository) {
    await activateFsaHandle(handle, { preserveBackup: true });
    return;
  }
  const monitorRepository = new NotebookRepository(adapter, {
    deviceId: getDeviceId(),
    now: () => Date.now(),
  });
  const loaded = await monitorRepository.loadNotebook();
  if (!loaded.ok) {
    handleActivationFailure(loaded.error, {
      backend: "fsa",
      folderName: handle.name || state.folderName || "Notebook",
      folderPath: null,
      fsaHandle: handle,
    });
    return;
  }
  currentFsaHandle = handle;
  startActiveMonitor(adapter, loaded.notebook);
  patchState({
    phase: "active",
    backend: "fsa",
    folderPath: null,
    folderName: handle.name || state.folderName || "Notebook",
    pendingFolderPath: null,
    pendingFolderName: null,
    pendingBackend: null,
    pendingHasManifest: null,
    busy: false,
    error: null,
    retryable: false,
    conflicts: loaded.notebook.conflicts,
    lastCheckedAt: Date.now(),
  });
}

/**
 * Called by the explicit "Reconnect folder" action. requestPermission must run
 * from this user gesture. Any local edits made while permission was missing
 * are synced first; if the external change conflicted, they stay in conflict
 * copies and the local workspace is not discarded.
 */
export async function reconnectNotebookFolder(): Promise<void> {
  if (state.busy) return;
  if (state.backend !== "fsa") {
    await retryActiveNotebook();
    return;
  }
  const handle = currentFsaHandle ?? (await loadPersistedFsaNotebookHandle());
  if (!handle) {
    patchState({
      phase: "relink",
      backend: "fsa",
      folderPath: null,
      error: "The saved folder handle is missing. Re-link the folder.",
      retryable: false,
      busy: false,
    });
    return;
  }
  currentFsaHandle = handle;
  patchState({
    busy: true,
    error: null,
    retryable: false,
    folderName: handle.name || state.folderName,
  });
  const permission = await requestFsaPermission(handle);
  if (permission !== "granted") {
    patchState({
      phase: "reconnect",
      backend: "fsa",
      folderPath: null,
      folderName: handle.name || state.folderName || "Notebook",
      busy: false,
      retryable: true,
      error:
        permission === "denied"
          ? "Folder permission was denied. Allow it in the browser's site settings, choose another folder, or switch to local storage."
          : null,
    });
    return;
  }
  patchState({
    phase: "opening",
    backend: "fsa",
    folderPath: null,
    folderName: handle.name || state.folderName || "Notebook",
    busy: true,
    error: null,
    retryable: false,
  });
  if (
    activeAdapter &&
    activeRepository &&
    activeBackend === "fsa" &&
    hasLocalDifferences()
  ) {
    try {
      await performNotebookSync();
    } catch (error) {
      patchState({
        busy: false,
        error: errorMessage(error),
        retryable: isRetryableError(error),
      });
      return;
    }
    if (state.phase === "reconnect") return;
    if (conflictedIds.size > 0 || state.conflicts.length > 0) {
      await resumeReconnectedFsaSession(handle);
      return;
    }
  }
  await activateFsaHandle(handle, { preserveBackup: true });
}

export async function retryActiveNotebook(): Promise<void> {
  if (state.busy) return;
  if (state.backend === "tauri") {
    if (state.folderPath) {
      await activateTauriPath(state.folderPath, { preserveBackup: true });
    }
    return;
  }
  if (state.backend === "fsa") {
    if (state.phase === "reconnect") {
      await reconnectNotebookFolder();
      return;
    }
    const handle = currentFsaHandle ?? (await loadPersistedFsaNotebookHandle());
    if (!handle) {
      patchState({
        phase: "relink",
        backend: "fsa",
        folderPath: null,
        error: "The saved folder handle is missing. Re-link the folder.",
        retryable: false,
      });
      return;
    }
    await activateFsaHandle(handle, { preserveBackup: true });
    return;
  }
  if (state.backend === "indexeddb") {
    await activateIndexedDb({ preserveBackup: true });
  }
}

export async function checkNotebookNow(): Promise<void> {
  if (state.busy) return;
  if (state.backend === "fsa" && currentFsaHandle) {
    const permission = await queryFsaPermission(currentFsaHandle);
    if (permission !== "granted") {
      enterFsaReconnect(currentFsaHandle);
      return;
    }
  }
  if (activeMonitor) {
    await activeMonitor.poll();
    if (pendingMonitorHandling) await pendingMonitorHandling;
    return;
  }
  await retryActiveNotebook();
}

function resetPendingSelection(): void {
  pendingTauriPath = null;
  pendingFsaHandle = null;
}

export function switchToLocalStorage(): void {
  stopActiveSession();
  clearConfig();
  const hadFsa = state.backend === "fsa";
  resetPendingSelection();
  currentFsaHandle = null;
  if (hadFsa) void forgetPersistedFsaNotebookHandle().catch(() => undefined);
  patchState({
    phase: "local",
    backend: null,
    folderPath: null,
    folderName: null,
    pendingFolderPath: null,
    pendingFolderName: null,
    pendingBackend: null,
    pendingHasManifest: null,
    busy: false,
    error: null,
    retryable: false,
    conflicts: [],
    lastCheckedAt: null,
  });
  void refreshBrowserNotebookAvailability();
}

export function restoreLocalBackup(): boolean {
  const backup = readLocalBackup();
  if (!backup) return false;
  stopActiveSession();
  clearConfig();
  const hadFsa = state.backend === "fsa";
  resetPendingSelection();
  currentFsaHandle = null;
  if (hadFsa) void forgetPersistedFsaNotebookHandle().catch(() => undefined);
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
    backend: null,
    folderPath: null,
    folderName: null,
    pendingFolderPath: null,
    pendingFolderName: null,
    pendingBackend: null,
    pendingHasManifest: null,
    busy: false,
    error: null,
    retryable: false,
    conflicts: [],
    lastCheckedAt: null,
  });
  void refreshBrowserNotebookAvailability();
  return true;
}

export async function exportActiveNotebookZip(): Promise<
  | { readonly ok: true; readonly bytes: Uint8Array; readonly fileName: string }
  | { readonly ok: false; readonly error: string }
> {
  if (!activeAdapter || state.phase !== "active") {
    return { ok: false, error: "There is no active Notebook to export." };
  }
  const result = await exportNotebookZip(activeAdapter);
  if (!result.ok) return result;
  return {
    ok: true,
    bytes: result.bytes,
    fileName: buildNotebookZipFileName(
      state.backend === "indexeddb" ? "Browser Notebook" : state.folderName
    ),
  };
}

/**
 * Imports a ZIP into browser IndexedDB and activates it. Validation completes
 * before anything is replaced; a corrupt archive leaves existing data intact.
 * A folder notebook is never modified by an import.
 */
export async function importNotebookZipToBrowser(
  bytes: Uint8Array
): Promise<
  { readonly ok: true } | { readonly ok: false; readonly error: string }
> {
  if (state.busy) {
    return { ok: false, error: "Another Notebook operation is still running." };
  }
  if (state.runtime === "tauri") {
    return { ok: false, error: "ZIP import is only available in the web app." };
  }
  patchState({ busy: true, error: null, retryable: false });
  try {
    const parsed = await parseNotebookZip(bytes);
    if (!parsed.ok) {
      patchState({ busy: false });
      return { ok: false, error: `Import failed: ${parsed.error}` };
    }
    if (!saveLocalBackupSnapshot()) {
      patchState({ busy: false });
      return {
        ok: false,
        error:
          "Import failed: the local backup could not be saved, so nothing was replaced.",
      };
    }
    await replaceIndexedDbNotebook(parsed.files);
    await activateIndexedDb({ preserveBackup: true });
    if (state.phase !== "active") {
      return {
        ok: false,
        error: state.error ?? "Import could not activate the browser notebook.",
      };
    }
    return { ok: true };
  } catch (error) {
    patchState({
      busy: false,
      error: errorMessage(error),
      retryable: isRetryableError(error),
    });
    return { ok: false, error: errorMessage(error) };
  }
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
