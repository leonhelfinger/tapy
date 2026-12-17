import { useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth/auth-store";
import { useSettings } from "@/lib/settings-store";
import { accountsEnabled } from "@/lib/features";
import {
  ensureValidUuid,
  fetchUserSheetsFromSupabase,
  isUuid,
  syncSheetsToSupabase,
} from "@/lib/supabase";
import { SheetDocument } from "@/types/sheets";
import { loadTombstones } from "./sheets-storage";
import { commitWorkspaceState, getClientSnapshot } from "./sheets-store";
import { StoredWorkspaceState } from "./sheets-types";

const syncedTimestamps = new Map<string, number>();

export function mergeRemoteSheetsWithLocal(
  localSheets: ReadonlyArray<SheetDocument>,
  remoteSheets: ReadonlyArray<SheetDocument>,
  tombstones: ReadonlySet<string> = new Set()
): {
  readonly mergedSheets: ReadonlyArray<SheetDocument>;
  readonly hasChanges: boolean;
} {
  const localMap = new Map(localSheets.map((s) => [s.id, s]));
  let hasChanges = false;
  const merged: SheetDocument[] = [];

  for (const remote of remoteSheets) {
    if (tombstones.has(remote.id)) continue;
    const local = localMap.get(remote.id);
    if (!local) {
      merged.push(remote);
      hasChanges = true;
    } else if (remote.updatedAt > local.updatedAt) {
      merged.push({
        ...local,
        title: remote.title,
        content: remote.content,
        folderId: remote.folderId,
        deletedAt: remote.deletedAt,
        updatedAt: remote.updatedAt,
      });
      hasChanges = true;
    } else {
      merged.push(local);
    }
    localMap.delete(remote.id);
  }

  for (const remainingLocal of localMap.values()) {
    merged.push(remainingLocal);
  }

  return { mergedSheets: merged, hasChanges };
}

export function migrateGuestSheetsToUser(
  state: StoredWorkspaceState,
  userId: string,
  existingRemoteSheetIds: ReadonlySet<string> = new Set()
): { nextState: StoredWorkspaceState; idMapping: Map<string, string> } {
  if (!isUuid(userId)) {
    return { nextState: state, idMapping: new Map() };
  }
  const idMapping = new Map<string, string>();
  const nextSheets: SheetDocument[] = [];

  for (const sheet of state.sheets) {
    // Das Erst-Sheet ist leer und trägt keine Nutzerdaten; es darf die
    // Cloud-Sheets nicht überschreiben. Inhalt statt ID, weil die ID eine
    // echte UUID ist und pro Installation verschieden.
    const isUnmodifiedDefault = sheet.content.trim().length === 0;

    if (existingRemoteSheetIds.size > 0 && isUnmodifiedDefault) {
      continue;
    }

    const canonicalId = isUuid(sheet.id) ? sheet.id : ensureValidUuid(sheet.id);
    if (canonicalId !== sheet.id) {
      idMapping.set(sheet.id, canonicalId);
    }

    nextSheets.push({
      ...sheet,
      id: canonicalId,
      userId,
      updatedAt: sheet.updatedAt,
    });
  }

  const nextActiveId =
    state.activeSheetId === null
      ? null
      : (idMapping.get(state.activeSheetId) ?? state.activeSheetId);
  const openTabs =
    state.openTabSheetIds ??
    (state.activeSheetId === null ? [] : [state.activeSheetId]);
  const nextTabs = openTabs.map((id) => idMapping.get(id) ?? id);

  return {
    nextState: {
      ...state,
      sheets: nextSheets.length > 0 ? nextSheets : state.sheets,
      activeSheetId: nextActiveId,
      openTabSheetIds: nextTabs,
    },
    idMapping,
  };
}

/**
 * Single gate for the cloud-sync start path. Tapy 1.0 builds with accounts
 * disabled, so neither the initial pull nor the debounced push may run.
 */
export function shouldSyncWithCloud(
  hasUser: boolean,
  syncAcrossDevices: boolean
): boolean {
  return accountsEnabled && hasUser && syncAcrossDevices;
}

export function useSheetCloudSync(state: StoredWorkspaceState): void {
  const { user } = useAuth();
  const settings = useSettings();
  const pushDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isInitialSyncDoneRef = useRef(false);

  useEffect(() => {
    if (!accountsEnabled || !user) {
      isInitialSyncDoneRef.current = false;
      return;
    }
    let isMounted = true;
    void fetchUserSheetsFromSupabase(user.id).then((remoteSheets) => {
      if (!isMounted) return;
      const current = getClientSnapshot();
      const tombstones = loadTombstones();
      const remote = remoteSheets ?? [];

      const remoteIds = new Set(remote.map((r) => r.id));
      for (const r of remote) {
        syncedTimestamps.set(r.id, r.updatedAt);
      }

      // Prüfe, ob lokale Gast-Sheets existieren, die migriert werden müssen
      const hasUnlinkedSheets = current.sheets.some(
        (s) => s.userId !== user.id
      );
      let workingState = current;
      if (hasUnlinkedSheets) {
        const migration = migrateGuestSheetsToUser(current, user.id, remoteIds);
        workingState = migration.nextState;
      }

      const { mergedSheets, hasChanges } = mergeRemoteSheetsWithLocal(
        workingState.sheets,
        remote,
        tombstones
      );

      if (hasChanges || hasUnlinkedSheets) {
        commitWorkspaceState({
          ...workingState,
          sheets: mergedSheets,
        });
      }

      isInitialSyncDoneRef.current = true;
    });

    return () => {
      isMounted = false;
    };
  }, [user]);

  useEffect(() => {
    if (
      !user ||
      !shouldSyncWithCloud(true, settings.syncAcrossDevices) ||
      !isInitialSyncDoneRef.current
    ) {
      return;
    }

    const dirtySheets = state.sheets.filter(
      (sheet) => sheet.updatedAt > (syncedTimestamps.get(sheet.id) ?? 0)
    );
    if (dirtySheets.length === 0) return;

    if (pushDebounceRef.current !== null) {
      clearTimeout(pushDebounceRef.current);
    }

    const inFlightTimestamps = new Map(
      dirtySheets.map((s) => [s.id, s.updatedAt])
    );

    const performSync = async (): Promise<void> => {
      const ok = await syncSheetsToSupabase(user.id, dirtySheets);
      if (ok) {
        for (const [id, ts] of inFlightTimestamps.entries()) {
          const prev = syncedTimestamps.get(id) ?? 0;
          syncedTimestamps.set(id, Math.max(prev, ts));
        }
      }
    };

    pushDebounceRef.current = setTimeout(() => {
      void performSync();
    }, 1000);

    return () => {
      if (pushDebounceRef.current !== null) {
        clearTimeout(pushDebounceRef.current);
      }
    };
  }, [user, state.sheets, settings.syncAcrossDevices]);
}
