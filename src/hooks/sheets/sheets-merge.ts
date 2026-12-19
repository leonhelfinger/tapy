import { SheetDocument } from "@/types/sheets";
import { StoredWorkspaceState, TombstoneRecord } from "./sheets-types";

export interface MergeWorkspaceOptions {
  readonly tombstones?: ReadonlyArray<TombstoneRecord>;
}

function sameValue(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (left === undefined || right === undefined) return false;
  return JSON.stringify(left) === JSON.stringify(right);
}

export function getWorkspaceRevision(
  state: Pick<StoredWorkspaceState, "revision"> | null | undefined
): number {
  const revision = state?.revision;
  return typeof revision === "number" &&
    Number.isFinite(revision) &&
    revision > 0
    ? Math.floor(revision)
    : 0;
}

export function nextWorkspaceRevision(
  ...states: ReadonlyArray<
    Pick<StoredWorkspaceState, "revision"> | null | undefined
  >
): number {
  return Math.max(0, ...states.map((state) => getWorkspaceRevision(state))) + 1;
}

function pickNewerSheet(
  local: SheetDocument,
  remote: SheetDocument
): SheetDocument {
  if (sameValue(local, remote)) return local;
  if (local.updatedAt !== remote.updatedAt) {
    return local.updatedAt > remote.updatedAt ? local : remote;
  }
  // Beide Änderungen tragen denselben Millisekunden-Stempel: der lokale
  // Vorgang ist die aktuelle Nutzeraktion und gewinnt deterministisch.
  return local;
}

function mergeSheets(
  base: ReadonlyArray<SheetDocument>,
  local: ReadonlyArray<SheetDocument>,
  remote: ReadonlyArray<SheetDocument>,
  tombstones: ReadonlyMap<string, number>
): SheetDocument[] {
  const baseById = new Map(base.map((sheet) => [sheet.id, sheet]));
  const localById = new Map(local.map((sheet) => [sheet.id, sheet]));
  const remoteById = new Map(remote.map((sheet) => [sheet.id, sheet]));

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const sheet of [...base, ...local, ...remote]) {
    if (!seen.has(sheet.id)) {
      seen.add(sheet.id);
      ids.push(sheet.id);
    }
  }

  const merged: SheetDocument[] = [];
  for (const id of ids) {
    const baseSheet = baseById.get(id);
    const localSheet = localById.get(id);
    const remoteSheet = remoteById.get(id);

    if (baseSheet === undefined) {
      // Auf einer oder beiden Seiten neu angelegt.
      if (localSheet && remoteSheet) {
        merged.push(pickNewerSheet(localSheet, remoteSheet));
      } else if (localSheet ?? remoteSheet) {
        merged.push((localSheet ?? remoteSheet) as SheetDocument);
      }
      continue;
    }

    const localChanged = !sameValue(localSheet, baseSheet);
    const remoteChanged = !sameValue(remoteSheet, baseSheet);

    if (!localChanged) {
      if (remoteSheet) merged.push(remoteSheet);
      continue;
    }
    if (!remoteChanged) {
      if (localSheet) merged.push(localSheet);
      continue;
    }

    if (localSheet && remoteSheet) {
      merged.push(pickNewerSheet(localSheet, remoteSheet));
      continue;
    }

    // Löschung gegen Bearbeitung: eine spätere Bearbeitung überlebt eine
    // ältere Löschmarke; sonst gewinnt die Löschung.
    const survivor = localSheet ?? remoteSheet;
    if (!survivor) continue;
    const deletedAt = tombstones.get(id);
    if (deletedAt !== undefined && deletedAt >= survivor.updatedAt) {
      continue;
    }
    merged.push(survivor);
  }

  return merged;
}

/* Ordner und Tags haben keinen updatedAt. Dreier-Merge mit stabiler Id:
   - Neuanlagen beider Seiten werden vereinigt.
   - Eine Löschung (auf einer Seite fehlend) gewinnt gegen eine Bearbeitung.
   - Ändern beide Seiten denselben Eintrag, gewinnt die lokale Aktion. */
function mergeKeyedCollection<T extends { readonly id: string }>(
  base: ReadonlyArray<T>,
  local: ReadonlyArray<T>,
  remote: ReadonlyArray<T>
): T[] {
  const baseById = new Map(base.map((entry) => [entry.id, entry]));
  const localById = new Map(local.map((entry) => [entry.id, entry]));
  const remoteById = new Map(remote.map((entry) => [entry.id, entry]));

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const entry of [...base, ...local, ...remote]) {
    if (!seen.has(entry.id)) {
      seen.add(entry.id);
      ids.push(entry.id);
    }
  }

  const merged: T[] = [];
  for (const id of ids) {
    const baseEntry = baseById.get(id);
    const localEntry = localById.get(id);
    const remoteEntry = remoteById.get(id);

    if (baseEntry === undefined) {
      const added = localEntry ?? remoteEntry;
      if (added) merged.push(added);
      continue;
    }

    if (!localEntry || !remoteEntry) {
      // Auf mindestens einer Seite gelöscht: nicht wiederbeleben.
      continue;
    }

    if (sameValue(localEntry, baseEntry)) {
      merged.push(remoteEntry);
    } else {
      merged.push(localEntry);
    }
  }
  return merged;
}

/**
 * Führt ein lokales Kommando (base -> local) mit dem inzwischen persistierten
 * Stand (remote) zusammen. Sheet-Identität ist die stabile Id, nicht der
 * Tab-/Listenindex. UI-Zustand (aktives Sheet, Tabs, Ansicht) bleibt lokal,
 * damit ein Write in einem anderen Tab nicht den aktiven Editor wechselt.
 */
export function mergeWorkspaceStates(
  base: StoredWorkspaceState,
  local: StoredWorkspaceState,
  remote: StoredWorkspaceState,
  options: MergeWorkspaceOptions = {}
): StoredWorkspaceState {
  const tombstoneMap = new Map(
    (options.tombstones ?? []).map((record) => [record.id, record.deletedAt])
  );
  const sheets = mergeSheets(
    base.sheets,
    local.sheets,
    remote.sheets,
    tombstoneMap
  );
  const allActive = new Set(
    sheets
      .filter((sheet) => typeof sheet.deletedAt !== "number")
      .map((sheet) => sheet.id)
  );
  const localTabs = local.openTabSheetIds ?? base.openTabSheetIds ?? [];
  const openTabSheetIds = localTabs.filter((id) => allActive.has(id));
  const activeSheetId =
    local.activeSheetId !== null && allActive.has(local.activeSheetId)
      ? local.activeSheetId
      : (local.activeSheetId ?? remote.activeSheetId);

  return {
    sheets,
    folders: mergeKeyedCollection(base.folders, local.folders, remote.folders),
    tags: mergeKeyedCollection(
      base.tags ?? [],
      local.tags ?? [],
      remote.tags ?? []
    ),
    activeSheetId,
    viewMode: local.viewMode,
    openTabSheetIds,
    revision: Math.max(
      getWorkspaceRevision(base),
      getWorkspaceRevision(local),
      getWorkspaceRevision(remote)
    ),
  };
}
