"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { useAuth } from "@/lib/auth/auth-store";
import { useSettings } from "@/lib/settings-store";
import { SheetHistoryEntry } from "@/types/sheets";
import { useSheetCloudSync } from "./sheets/sheets-cloud-sync";
import {
  closeTabAction,
  createSheetAction,
  duplicateSheetAction,
  moveSheetToTrashOrDeleteAction,
  openTabAction,
  permanentlyDeleteSheetAction,
  renameSheetAction,
  resetToDefaultSheetsAction,
  restoreSheetAction,
  selectSheetAction,
  toggleFavoriteSheetAction,
  toggleLockSheetAction,
  toggleOfflineAvailableAction,
} from "./sheets/sheets-crud-actions";
import {
  createSheetTagAction,
  setTagOnSheetsAction,
} from "@/hooks/sheets/sheets-tag-actions";
import {
  createFolderAction,
  moveSheetToFolderAction,
} from "./sheets/sheets-folder-actions";
import {
  commitWorkspaceState,
  getPersistenceStatus,
  getWorkspaceLoadIssue,
  isClientSnapshotReady,
  getClientSnapshot,
  getServerSnapshot,
  initializeWorkspaceCrossTabSync,
  normalizeWorkspaceState,
  subscribeToPersistenceStatus,
  subscribeToStore,
  updateSingleSheet,
} from "./sheets/sheets-store";
import {
  PersistenceStatus,
  purgeExpiredTrashedSheets,
  UseSheetsResult,
} from "./sheets/sheets-types";
import type { WorkspaceLoadIssue } from "./sheets/sheets-storage";

export * from "./sheets/sheets-types";
export { purgeExpiredTrashedSheets };

function buildHistoryEntry(
  title: string,
  content: string,
  editorName: string
): SheetHistoryEntry {
  const words = content.trim()
    ? content.trim().split(/\s+/).filter(Boolean).length
    : 0;
  return {
    id: `hist-${Date.now()}`,
    timestamp: Date.now(),
    title,
    content,
    characterCount: content.length,
    wordCount: words,
    editedBy: editorName,
  };
}

export function useWorkspaceSnapshotReady(): boolean {
  return useSyncExternalStore(
    subscribeToStore,
    isClientSnapshotReady,
    () => false
  );
}

export function usePersistenceStatus(): PersistenceStatus {
  return useSyncExternalStore(
    subscribeToPersistenceStatus,
    getPersistenceStatus,
    () => "saved"
  );
}

export function useWorkspaceLoadIssue(): WorkspaceLoadIssue | null {
  return useSyncExternalStore(
    subscribeToStore,
    getWorkspaceLoadIssue,
    () => null
  );
}

export function useSheets(): UseSheetsResult {
  const state = useSyncExternalStore(
    subscribeToStore,
    getClientSnapshot,
    getServerSnapshot
  );
  const settings = useSettings();
  const { user } = useAuth();
  useSheetCloudSync(state);

  useEffect(() => initializeWorkspaceCrossTabSync(), []);

  useEffect(() => {
    const purged = purgeExpiredTrashedSheets(
      state.sheets,
      settings.trashRetention
    );
    if (purged.length !== state.sheets.length) {
      commitWorkspaceState(
        normalizeWorkspaceState({ ...state, sheets: purged })
      );
    }
  }, [state, settings.trashRetention]);

  const activeSheets = useMemo(
    () => state.sheets.filter((sheet) => typeof sheet.deletedAt !== "number"),
    [state.sheets]
  );
  const favoriteSheets = useMemo(
    () => activeSheets.filter((sheet) => Boolean(sheet.isFavorite)),
    [activeSheets]
  );
  const recentSheets = useMemo(
    () => [...activeSheets].sort((a, b) => b.updatedAt - a.updatedAt),
    [activeSheets]
  );
  const trashedSheets = useMemo(
    () =>
      state.sheets
        .filter((sheet) => typeof sheet.deletedAt === "number")
        .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
    [state.sheets]
  );
  const activeSheet =
    activeSheets.find((sheet) => sheet.id === state.activeSheetId) ??
    activeSheets[0] ??
    null;

  const openTabSheetIds = useMemo(
    () =>
      state.openTabSheetIds ?? (activeSheet === null ? [] : [activeSheet.id]),
    [state.openTabSheetIds, activeSheet]
  );
  const openTabSheets = useMemo(() => {
    const idSet = new Set(openTabSheetIds);
    return activeSheets.filter((s) => idSet.has(s.id));
  }, [openTabSheetIds, activeSheets]);

  const historyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingHistoryRef = useRef<{
    sheetId: string;
    title: string;
    content: string;
  } | null>(null);

  const flushPendingHistory = useCallback((): void => {
    if (historyTimeoutRef.current !== null) {
      clearTimeout(historyTimeoutRef.current);
      historyTimeoutRef.current = null;
    }
    const pending = pendingHistoryRef.current;
    if (!pending) return;
    pendingHistoryRef.current = null;

    updateSingleSheet(pending.sheetId, (sheet) => {
      const editorName = user?.displayName || user?.name || "Du";
      const entry = buildHistoryEntry(
        pending.title,
        pending.content,
        editorName
      );
      const existingHistory = sheet.history || [];
      return {
        ...sheet,
        history: [entry, ...existingHistory.slice(0, 14)],
      };
    });
  }, [user]);

  useEffect(() => {
    const handleUnloadOrHide = (): void => {
      flushPendingHistory();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", handleUnloadOrHide);
      window.addEventListener("visibilitychange", handleUnloadOrHide);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("beforeunload", handleUnloadOrHide);
        window.removeEventListener("visibilitychange", handleUnloadOrHide);
      }
      flushPendingHistory();
    };
  }, [flushPendingHistory]);

  const updateActiveSheetContent = useCallback(
    (nextContent: string): void => {
      if (activeSheet === null || activeSheet.isLocked) return;
      const sheetId = activeSheet.id;
      const sheetTitle = activeSheet.title;
      updateSingleSheet(sheetId, (sheet) => ({
        ...sheet,
        content: nextContent,
        updatedAt: Date.now(),
      }));

      if (!settings.autoBackups) {
        pendingHistoryRef.current = null;
        if (historyTimeoutRef.current !== null) {
          clearTimeout(historyTimeoutRef.current);
          historyTimeoutRef.current = null;
        }
        return;
      }

      pendingHistoryRef.current = {
        sheetId,
        title: sheetTitle,
        content: nextContent,
      };
      if (historyTimeoutRef.current !== null) {
        clearTimeout(historyTimeoutRef.current);
      }
      historyTimeoutRef.current = setTimeout(() => {
        flushPendingHistory();
      }, 400);
    },
    [activeSheet, flushPendingHistory, settings.autoBackups]
  );

  /* Wiederherstellen einer Version: der ersetzte Stand wird als eigener
     Eintrag gesichert, bevor Titel und Inhalt ueberschrieben werden. Damit
     ist der Klick umkehrbar, auch wenn der ersetzte Stand nie im Verlauf
     stand (z. B. eine Aenderung, die noch im 400-ms-Puffer lag). Der
     wiederhergestellte Stand selbst wird nicht erneut eingetragen. */
  const restoreActiveSheetVersion = useCallback(
    (version: { readonly title: string; readonly content: string }): void => {
      if (activeSheet === null || activeSheet.isLocked) return;
      const sheetId = activeSheet.id;
      if (historyTimeoutRef.current !== null) {
        clearTimeout(historyTimeoutRef.current);
        historyTimeoutRef.current = null;
      }
      pendingHistoryRef.current = null;
      updateSingleSheet(sheetId, (sheet) => {
        if (
          sheet.content === version.content &&
          sheet.title === version.title
        ) {
          return sheet;
        }
        const editorName = user?.displayName || user?.name || "Du";
        const snapshot = buildHistoryEntry(
          sheet.title,
          sheet.content,
          editorName
        );
        const existingHistory = sheet.history || [];
        /* Steht der ersetzte Stand schon irgendwo im Verlauf, ist er
           gesichert — sonst stuende er nach dem Klick zweimal im Popover
           (auch bei zwei Wiederherstellungen hintereinander). */
        const alreadySaved = existingHistory.some(
          (item) => item.content === sheet.content && item.title === sheet.title
        );
        const history = alreadySaved
          ? existingHistory
          : [snapshot, ...existingHistory];
        return {
          ...sheet,
          title: version.title.trim() || sheet.title,
          content: version.content,
          history: history.slice(0, 15),
          updatedAt: Date.now(),
        };
      });
    },
    [activeSheet, user]
  );

  const deleteSheet = useCallback(
    (sheetId: string): void => {
      moveSheetToTrashOrDeleteAction(sheetId, settings.trashRetention);
    },
    [settings.trashRetention]
  );

  return {
    sheets: activeSheets,
    trashedSheets,
    favoriteSheets,
    recentSheets,
    openTabSheetIds,
    openTabSheets,
    folders: state.folders,
    tags: state.tags ?? [],
    createTag: createSheetTagAction,
    setTagOnSheets: setTagOnSheetsAction,
    activeSheet,
    activeSheetId: activeSheet?.id ?? null,
    viewMode: state.viewMode,
    selectSheet: selectSheetAction,
    createSheet: createSheetAction,
    renameSheet: renameSheetAction,
    deleteSheet,
    restoreSheet: restoreSheetAction,
    permanentlyDeleteSheet: permanentlyDeleteSheetAction,
    moveSheetToFolder: moveSheetToFolderAction,
    createFolder: createFolderAction,
    updateActiveSheetContent,
    restoreActiveSheetVersion,
    resetToDefaultSheets: resetToDefaultSheetsAction,
    toggleFavoriteSheet: toggleFavoriteSheetAction,
    toggleLockSheet: toggleLockSheetAction,
    toggleOfflineAvailable: toggleOfflineAvailableAction,
    duplicateSheet: duplicateSheetAction,
    closeTab: closeTabAction,
    openTab: openTabAction,
  };
}
