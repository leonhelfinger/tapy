import { createInitialSheets } from "@/lib/sheet-utils";
import { TrashRetentionSetting } from "@/lib/settings-store";
import {
  CreateSheetOptions,
  DEFAULT_FOLDERS,
  SheetDocument,
  SheetFolder,
  SheetTag,
  SidebarViewMode,
} from "@/types/sheets";

export const STORAGE_KEY_WORKSPACE = "tapy.workspace.v3";
export const STORAGE_KEY_TOMBSTONES = "tapy.workspace.tombstones.v1";
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const TOMBSTONE_RETENTION_MS = 14 * MS_PER_DAY;

export type PersistenceStatus = "saved" | "saving" | "quota-exceeded" | "error";

export interface StoredWorkspaceState {
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly folders: ReadonlyArray<SheetFolder>;
  /* Null ist ein gültiger Zustand: der Workspace darf leer sein. */
  readonly activeSheetId: string | null;
  readonly viewMode: SidebarViewMode;
  readonly openTabSheetIds?: ReadonlyArray<string>;
  /* Additiv: alte Stände tragen das Feld nicht und laden unverändert. */
  readonly tags?: ReadonlyArray<SheetTag>;
  /* Jeder erfolgreiche Write erhöht die Revision. Alte Stände (ohne Feld)
     werden als Revision 0 gelesen. */
  readonly revision?: number;
}

export interface PersistResult {
  readonly success: boolean;
  readonly prunedState?: StoredWorkspaceState;
}

export interface UseSheetsResult {
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly trashedSheets: ReadonlyArray<SheetDocument>;
  readonly favoriteSheets: ReadonlyArray<SheetDocument>;
  readonly recentSheets: ReadonlyArray<SheetDocument>;
  readonly openTabSheetIds: ReadonlyArray<string>;
  readonly openTabSheets: ReadonlyArray<SheetDocument>;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly tags: ReadonlyArray<SheetTag>;
  /* Persistiert einen neuen Tag und liefert seine Id; ein vorhandener Name
     gibt die bestehende Id zurueck. Ein Bulk-Klick schreibt einmal. */
  readonly createTag: (tag: SheetTag) => string;
  readonly setTagOnSheets: (
    sheetIds: ReadonlyArray<string>,
    tagId: string,
    enabled: boolean
  ) => void;
  readonly activeSheet: SheetDocument | null;
  readonly activeSheetId: string | null;
  readonly viewMode: SidebarViewMode;
  readonly selectSheet: (sheetId: string) => void;
  readonly createSheet: (
    folderId?: string,
    initialTitle?: string,
    initialContent?: string,
    options?: CreateSheetOptions
  ) => void;
  readonly renameSheet: (sheetId: string, nextTitle: string) => void;
  readonly deleteSheet: (sheetId: string) => void;
  readonly restoreSheet: (sheetId: string) => void;
  readonly permanentlyDeleteSheet: (sheetId: string) => void;
  readonly moveSheetToFolder: (sheetId: string, targetFolderId: string) => void;
  readonly createFolder: (folderName: string) => void;
  readonly deleteFolder: (folderId: string) => void;
  readonly toggleFolderCollapsed: (folderId: string) => void;
  readonly updateActiveSheetContent: (nextContent: string) => void;
  /* Setzt Titel und Inhalt einer Verlaufsversion und sichert den ersetzten
     Stand vorher als neuen Eintrag. */
  readonly restoreActiveSheetVersion: (version: {
    readonly title: string;
    readonly content: string;
  }) => void;
  readonly setViewMode: (nextViewMode: SidebarViewMode) => void;
  readonly resetToDefaultSheets: () => void;
  readonly toggleFavoriteSheet: (sheetId: string) => void;
  readonly toggleLockSheet: (sheetId: string) => void;
  readonly toggleOfflineAvailable: (sheetId: string) => void;
  readonly duplicateSheet: (sheetId: string) => void;
  readonly closeTab: (sheetId: string) => void;
  readonly openTab: (sheetId: string) => void;
}

const INITIAL_SHEETS = createInitialSheets();

/* Der erste Start ist leer: kein automatisch angelegtes „Sheet 1". */
export const SERVER_SNAPSHOT: StoredWorkspaceState = {
  sheets: [],
  folders: DEFAULT_FOLDERS,
  activeSheetId: null,
  viewMode: "list",
  openTabSheetIds: [],
  tags: [],
  revision: 0,
};

/* Nur der ausdrückliche Reset legt wieder ein Blatt an. */
export function createResetWorkspaceState(): StoredWorkspaceState {
  return {
    sheets: INITIAL_SHEETS,
    folders: DEFAULT_FOLDERS,
    activeSheetId: INITIAL_SHEETS[0].id,
    viewMode: "list",
    openTabSheetIds: [INITIAL_SHEETS[0].id],
    tags: [],
  };
}

export interface TombstoneRecord {
  readonly id: string;
  readonly deletedAt: number;
}

export function purgeExpiredTrashedSheets(
  sheets: ReadonlyArray<SheetDocument>,
  retention: TrashRetentionSetting,
  nowMs: number = Date.now()
): SheetDocument[] {
  if (retention === "never") return [...sheets];
  const retentionDaysMap: Record<
    Exclude<TrashRetentionSetting, "never">,
    number
  > = {
    immediate: 0,
    "7d": 7,
    "30d": 30,
    "90d": 90,
  };
  const maxAgeMs = retentionDaysMap[retention] * MS_PER_DAY;
  return sheets.filter((sheet) => {
    if (typeof sheet.deletedAt !== "number") return true;
    return nowMs - sheet.deletedAt < maxAgeMs && maxAgeMs > 0;
  });
}
