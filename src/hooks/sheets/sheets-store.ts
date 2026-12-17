import { SheetDocument } from "@/types/sheets";
import { pruneRetiredDemoSheets } from "./sheets-migration";
import {
  parseWorkspaceWithRecovery,
  persistWorkspaceState,
} from "./sheets-storage";
import {
  PersistenceStatus,
  SERVER_SNAPSHOT,
  STORAGE_KEY_WORKSPACE,
  StoredWorkspaceState,
} from "./sheets-types";

let cachedClientSnapshot: StoredWorkspaceState | null = null;
let currentPersistenceStatus: PersistenceStatus = "saved";
const storeListeners = new Set<() => void>();
const persistenceListeners = new Set<() => void>();

export function getClientSnapshot(): StoredWorkspaceState {
  if (cachedClientSnapshot !== null) return cachedClientSnapshot;
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  const rawStored = window.localStorage.getItem(STORAGE_KEY_WORKSPACE);
  const parsed = rawStored
    ? (parseWorkspaceWithRecovery(rawStored) ?? SERVER_SNAPSHOT)
    : SERVER_SNAPSHOT;
  // Kein Persistieren hier: das ist ein getSnapshot-Pfad. Der nächste Write
  // schreibt den bereinigten Stand ohnehin zurück.
  cachedClientSnapshot = normalizeWorkspaceState(pruneRetiredDemoSheets(parsed));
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

export function commitWorkspaceState(nextState: StoredWorkspaceState): void {
  const res = persistWorkspaceState(STORAGE_KEY_WORKSPACE, nextState);
  cachedClientSnapshot = res.prunedState ?? nextState;
  if (res.success) {
    setPersistenceStatus("saved");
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
