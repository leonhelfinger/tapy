import { SheetDocument } from "@/types/sheets";
import {
  getWorkspaceRevision,
  mergeWorkspaceStates,
  nextWorkspaceRevision,
} from "./sheets-merge";
import { pruneRetiredDemoSheets } from "./sheets-migration";
import {
  loadTombstoneRecords,
  parseWorkspaceWithDiagnostics,
  persistWorkspaceState,
  WorkspaceLoadIssue,
} from "./sheets-storage";
import {
  PersistenceStatus,
  SERVER_SNAPSHOT,
  STORAGE_KEY_WORKSPACE,
  StoredWorkspaceState,
} from "./sheets-types";

let cachedClientSnapshot: StoredWorkspaceState | null = null;
let currentPersistenceStatus: PersistenceStatus = "saved";
let currentWorkspaceLoadIssue: WorkspaceLoadIssue | null = null;
const storeListeners = new Set<() => void>();
const persistenceListeners = new Set<() => void>();
const WORKSPACE_SYNC_CHANNEL = "tapy-workspace-sync";
let crossTabCleanup: (() => void) | null = null;
let workspaceBroadcastChannel: BroadcastChannel | null = null;

export function getClientSnapshot(): StoredWorkspaceState {
  if (cachedClientSnapshot !== null) return cachedClientSnapshot;
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  const rawStored = window.localStorage.getItem(STORAGE_KEY_WORKSPACE);
  let parsed: StoredWorkspaceState = SERVER_SNAPSHOT;
  if (rawStored) {
    const result = parseWorkspaceWithDiagnostics(rawStored);
    if (result.issue) {
      currentWorkspaceLoadIssue = result.issue;
      cachedClientSnapshot = normalizeWorkspaceState(SERVER_SNAPSHOT);
      return cachedClientSnapshot;
    }
    parsed = result.state ?? SERVER_SNAPSHOT;
  }
  // Kein Persistieren hier: das ist ein getSnapshot-Pfad. Der nächste Write
  // schreibt den bereinigten Stand ohnehin zurück.
  cachedClientSnapshot = normalizeWorkspaceState(
    pruneRetiredDemoSheets(parsed)
  );
  return cachedClientSnapshot;
}

export function getServerSnapshot(): StoredWorkspaceState {
  return SERVER_SNAPSHOT;
}

/* Erst nach dem ersten echten Storage-Read ist „0 Sheets" eine Aussage ueber
   den Nutzer und nicht ueber den Server-Snapshot der Hydration. */
export function isClientSnapshotReady(): boolean {
  return typeof window !== "undefined" && cachedClientSnapshot !== null;
}

export function getPersistenceStatus(): PersistenceStatus {
  return currentPersistenceStatus;
}

export function getWorkspaceLoadIssue(): WorkspaceLoadIssue | null {
  return currentWorkspaceLoadIssue;
}

export function clearWorkspaceLoadIssue(): void {
  currentWorkspaceLoadIssue = null;
}

function setPersistenceStatus(status: PersistenceStatus): void {
  if (currentPersistenceStatus === status) return;
  currentPersistenceStatus = status;
  persistenceListeners.forEach((listener) => listener());
}

export function subscribeToStore(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

export function subscribeToPersistenceStatus(listener: () => void): () => void {
  persistenceListeners.add(listener);
  return () => {
    persistenceListeners.delete(listener);
  };
}

function readPersistedWorkspace(): StoredWorkspaceState | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  const rawStored = window.localStorage.getItem(STORAGE_KEY_WORKSPACE);
  if (!rawStored) return null;
  return parseWorkspaceWithDiagnostics(rawStored).state;
}

function broadcastWorkspaceChange(): void {
  try {
    workspaceBroadcastChannel?.postMessage({ type: "workspace-updated" });
  } catch {
    // Ein geschlossener Kanal darf den bereits erfolgreichen Write nicht
    // rückgängig machen; der storage-Event erreicht die anderen Tabs ebenso.
  }
}

/**
 * Liest den neuesten persistierten Stand und übernimmt ihn, ohne den lokalen
 * UI-Zustand (aktives Sheet, Tabs, Ansicht) zu kapern.
 */
export function syncWorkspaceFromStorage(): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  const remote = readPersistedWorkspace();
  if (!remote) return;
  currentWorkspaceLoadIssue = null;
  const local = cachedClientSnapshot;
  if (local === null) {
    cachedClientSnapshot = normalizeWorkspaceState(
      pruneRetiredDemoSheets(remote)
    );
    setPersistenceStatus("saved");
    storeListeners.forEach((listener) => listener());
    return;
  }
  if (getWorkspaceRevision(remote) <= getWorkspaceRevision(local)) return;

  const merged = mergeWorkspaceStates(local, local, remote, {
    tombstones: loadTombstoneRecords(),
  });
  cachedClientSnapshot = normalizeWorkspaceState(
    pruneRetiredDemoSheets({
      ...merged,
      activeSheetId: local.activeSheetId,
      openTabSheetIds: local.openTabSheetIds,
      viewMode: local.viewMode,
    })
  );
  setPersistenceStatus("saved");
  storeListeners.forEach((listener) => listener());
}

/**
 * Hält getrennte Tabs (und damit das Web-Paritätsniveau zum Desktop) auf
 * demselben Workspace. `storage` ist die Wahrheit; BroadcastChannel ist ein
 * schnellerer Hinweis für denselben Ursprung. Der Init ist idempotent.
 */
export function initializeWorkspaceCrossTabSync(): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.addEventListener !== "function"
  ) {
    return () => {};
  }
  if (crossTabCleanup !== null) return crossTabCleanup;

  const handleStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === STORAGE_KEY_WORKSPACE) {
      syncWorkspaceFromStorage();
    }
  };
  const handleFocus = (): void => {
    syncWorkspaceFromStorage();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener("focus", handleFocus);

  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(WORKSPACE_SYNC_CHANNEL);
    channel.onmessage = () => syncWorkspaceFromStorage();
    workspaceBroadcastChannel = channel;
  }
  syncWorkspaceFromStorage();

  const cleanup = (): void => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("focus", handleFocus);
    channel?.close();
    if (workspaceBroadcastChannel === channel) workspaceBroadcastChannel = null;
    crossTabCleanup = null;
  };
  crossTabCleanup = cleanup;
  return cleanup;
}

export function commitWorkspaceState(
  nextState: StoredWorkspaceState,
  options: { readonly replace?: boolean } = {}
): void {
  // Solange ein unlesbarer Stand auf die Entscheidung des Nutzers wartet,
  // darf kein normaler Write die Rohdaten überschreiben.
  if (currentWorkspaceLoadIssue !== null && !options.replace) return;
  const base = cachedClientSnapshot ?? getClientSnapshot();
  let workingState = nextState;
  // Explizite Resets/Importe ersetzen den Stand; ein alter (ggf. korrupter)
  // Remote-Stand darf weder erneut gelesen noch zurückgemergt werden.
  const remote = options.replace ? null : readPersistedWorkspace();

  if (
    !options.replace &&
    remote !== null &&
    getWorkspaceRevision(remote) > getWorkspaceRevision(base)
  ) {
    workingState = normalizeWorkspaceState(
      pruneRetiredDemoSheets(
        mergeWorkspaceStates(base, nextState, remote, {
          tombstones: loadTombstoneRecords(),
        })
      )
    );
  }

  const revision = nextWorkspaceRevision(base, remote, workingState);
  const stateToPersist: StoredWorkspaceState = {
    ...workingState,
    revision,
  };
  const res = persistWorkspaceState(STORAGE_KEY_WORKSPACE, stateToPersist);
  cachedClientSnapshot = res.prunedState ?? stateToPersist;
  if (res.success) {
    setPersistenceStatus("saved");
    broadcastWorkspaceChange();
  } else {
    setPersistenceStatus("quota-exceeded");
  }
  storeListeners.forEach((listener) => listener());
}

export function normalizeWorkspaceState(
  state: StoredWorkspaceState
): StoredWorkspaceState {
  const activeSheets = state.sheets.filter(
    (sheet) => typeof sheet.deletedAt !== "number"
  );
  /* Null Sheets sind gültig: kein Ersatzblatt, keine Tabs. */
  if (activeSheets.length === 0) {
    return { ...state, activeSheetId: null, openTabSheetIds: [] };
  }
  const hasValidActive = activeSheets.some(
    (sheet) => sheet.id === state.activeSheetId
  );
  const nextActiveId = hasValidActive
    ? (state.activeSheetId as string)
    : activeSheets[0].id;
  const nextTabs = (state.openTabSheetIds || []).filter((id) =>
    activeSheets.some((sheet) => sheet.id === id)
  );
  return {
    ...state,
    activeSheetId: nextActiveId,
    openTabSheetIds: nextTabs.length > 0 ? nextTabs : [nextActiveId],
  };
}

export function updateSingleSheet(
  targetId: string,
  updater: (sheet: SheetDocument) => SheetDocument
): void {
  const current = getClientSnapshot();
  const nextSheets = current.sheets.map((sheet) =>
    sheet.id === targetId ? updater(sheet) : sheet
  );
  commitWorkspaceState({ ...current, sheets: nextSheets });
}
