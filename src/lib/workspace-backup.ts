import {
  isValidSheetDocument,
  isValidSheetFolder,
  isValidSheetTag,
  isRecordObject,
  replaceTombstoneRecords,
} from "@/hooks/sheets/sheets-storage";
import {
  StoredWorkspaceState,
  TombstoneRecord,
} from "@/hooks/sheets/sheets-types";
import {
  DEFAULT_TAPY_SETTINGS,
  mergeStoredSettings,
  TapySettings,
  updateSettings,
} from "@/lib/settings-store";
import {
  commitWorkspaceState,
  clearWorkspaceLoadIssue,
} from "@/hooks/sheets/sheets-store";
import { RELEASE } from "@/lib/release";
import {
  DEFAULT_FOLDER_ID,
  DEFAULT_FOLDERS,
  SheetDocument,
  SheetHistoryEntry,
} from "@/types/sheets";

export const WORKSPACE_BACKUP_KIND = "tapy-workspace-backup";
export const WORKSPACE_BACKUP_VERSION = 1 as const;

export interface WorkspaceBackupV1 {
  readonly kind: typeof WORKSPACE_BACKUP_KIND;
  readonly version: typeof WORKSPACE_BACKUP_VERSION;
  readonly appVersion: string;
  readonly exportedAt: string;
  readonly workspace: StoredWorkspaceState;
  readonly tombstones: ReadonlyArray<TombstoneRecord>;
  readonly settings: TapySettings;
}

export interface WorkspaceBackupSource {
  readonly workspace: StoredWorkspaceState;
  readonly tombstones: ReadonlyArray<TombstoneRecord>;
  readonly settings: TapySettings;
  readonly appVersion?: string;
  readonly exportedAt?: string;
}

export type WorkspaceBackupImportErrorCode =
  | "invalid-json"
  | "invalid-schema"
  | "unsupported-version"
  | "invalid-workspace"
  | "invalid-settings"
  | "invalid-tombstones";

export type WorkspaceBackupImportResult =
  | {
      readonly ok: true;
      readonly backup: WorkspaceBackupV1;
      readonly sourceVersion: 0 | 1;
    }
  | {
      readonly ok: false;
      readonly error: WorkspaceBackupImportErrorCode;
    };

function isValidHistoryEntry(
  candidate: unknown
): candidate is SheetHistoryEntry {
  if (!isRecordObject(candidate)) return false;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.content === "string" &&
    typeof candidate.timestamp === "number" &&
    typeof candidate.characterCount === "number" &&
    typeof candidate.wordCount === "number" &&
    (candidate.editedBy === undefined || typeof candidate.editedBy === "string")
  );
}

function isValidImportedSheet(candidate: unknown): candidate is SheetDocument {
  if (!isValidSheetDocument(candidate)) return false;
  const record = candidate as unknown as Record<string, unknown>;
  if (record.folderId !== undefined && typeof record.folderId !== "string")
    return false;
  if (
    record.deletedAt !== undefined &&
    record.deletedAt !== null &&
    typeof record.deletedAt !== "number"
  ) {
    return false;
  }
  for (const field of [
    "isFavorite",
    "isLocked",
    "isOfflineAvailable",
  ] as const) {
    if (record[field] !== undefined && typeof record[field] !== "boolean")
      return false;
  }
  if (record.history !== undefined) {
    if (!Array.isArray(record.history)) return false;
    if (!record.history.every(isValidHistoryEntry)) return false;
  }
  return true;
}

function isValidImportedWorkspace(
  candidate: unknown
): candidate is StoredWorkspaceState {
  if (!isRecordObject(candidate)) return false;
  const record = candidate;
  if (
    !Array.isArray(record.sheets) ||
    !record.sheets.every(isValidImportedSheet)
  )
    return false;
  if (
    !Array.isArray(record.folders) ||
    !record.folders.every(isValidSheetFolder)
  )
    return false;
  if (!Array.isArray(record.tags) || !record.tags.every(isValidSheetTag))
    return false;
  if (!Array.isArray(record.openTabSheetIds)) return false;
  if (!record.openTabSheetIds.every((id) => typeof id === "string"))
    return false;
  if (
    record.activeSheetId !== null &&
    typeof record.activeSheetId !== "string"
  ) {
    return false;
  }
  if (record.viewMode !== "list" && record.viewMode !== "grid") return false;
  if (
    record.revision !== undefined &&
    (typeof record.revision !== "number" || !Number.isFinite(record.revision))
  ) {
    return false;
  }
  return true;
}

function isValidTombstone(candidate: unknown): candidate is TombstoneRecord {
  if (!isRecordObject(candidate)) return false;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.deletedAt === "number" &&
    Number.isFinite(candidate.deletedAt)
  );
}

function canonicalWorkspace(state: StoredWorkspaceState): StoredWorkspaceState {
  return {
    sheets: state.sheets,
    folders: state.folders,
    activeSheetId: state.activeSheetId,
    viewMode: state.viewMode,
    openTabSheetIds: state.openTabSheetIds ?? [],
    tags: state.tags ?? [],
    revision:
      typeof state.revision === "number" && Number.isFinite(state.revision)
        ? Math.max(0, Math.floor(state.revision))
        : 0,
  };
}

export function createWorkspaceBackup(
  source: WorkspaceBackupSource
): WorkspaceBackupV1 {
  return {
    kind: WORKSPACE_BACKUP_KIND,
    version: WORKSPACE_BACKUP_VERSION,
    appVersion: source.appVersion ?? RELEASE.version,
    exportedAt: source.exportedAt ?? new Date().toISOString(),
    workspace: canonicalWorkspace(source.workspace),
    tombstones: [...source.tombstones],
    settings: mergeStoredSettings(source.settings),
  };
}

export function serializeWorkspaceBackup(backup: WorkspaceBackupV1): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

function migrateLegacyBackup(
  parsed: Record<string, unknown>
): WorkspaceBackupImportResult {
  if (!Array.isArray(parsed.sheets))
    return { ok: false, error: "invalid-schema" };
  const sheets = parsed.sheets;
  if (!sheets.every(isValidImportedSheet)) {
    return { ok: false, error: "invalid-schema" };
  }
  const rawSettings = parsed.settings;
  if (rawSettings !== undefined && !isRecordObject(rawSettings)) {
    return { ok: false, error: "invalid-settings" };
  }
  const migratedSheets = (sheets as SheetDocument[]).map((sheet) => ({
    ...sheet,
    folderId: DEFAULT_FOLDER_ID,
  }));
  const createdAt = Date.now();
  const activeSheetId = migratedSheets[0]?.id ?? null;
  const folders = DEFAULT_FOLDERS.map((folder) => ({ ...folder, createdAt }));
  const workspace: StoredWorkspaceState = {
    sheets: migratedSheets,
    folders,
    activeSheetId,
    viewMode: "list",
    openTabSheetIds: activeSheetId === null ? [] : [activeSheetId],
    tags: [],
    revision: 0,
  };
  return {
    ok: true,
    sourceVersion: 0,
    backup: {
      kind: WORKSPACE_BACKUP_KIND,
      version: WORKSPACE_BACKUP_VERSION,
      appVersion: RELEASE.version,
      exportedAt:
        typeof parsed.exportedAt === "string"
          ? parsed.exportedAt
          : new Date().toISOString(),
      workspace,
      tombstones: [],
      settings: mergeStoredSettings(
        (rawSettings ?? DEFAULT_TAPY_SETTINGS) as Partial<TapySettings>
      ),
    },
  };
}

export function parseWorkspaceBackup(
  rawJson: string
): WorkspaceBackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "invalid-json" };
  }
  if (!isRecordObject(parsed)) return { ok: false, error: "invalid-schema" };

  const isV1 =
    parsed.kind === WORKSPACE_BACKUP_KIND &&
    parsed.version === WORKSPACE_BACKUP_VERSION;
  if (!isV1) {
    if (parsed.kind !== undefined || parsed.version !== undefined) {
      if (
        parsed.kind === WORKSPACE_BACKUP_KIND &&
        typeof parsed.version === "number"
      ) {
        return { ok: false, error: "unsupported-version" };
      }
    }
    // Alte Backups (vor Sprint 2) hatten nur { exportedAt, sheets, settings }.
    if (
      parsed.kind === undefined &&
      parsed.version === undefined &&
      Array.isArray(parsed.sheets)
    ) {
      return migrateLegacyBackup(parsed);
    }
    return { ok: false, error: "invalid-schema" };
  }

  if (!isValidImportedWorkspace(parsed.workspace)) {
    return { ok: false, error: "invalid-workspace" };
  }
  if (!isRecordObject(parsed.settings)) {
    return { ok: false, error: "invalid-settings" };
  }
  if (
    !Array.isArray(parsed.tombstones) ||
    !parsed.tombstones.every(isValidTombstone)
  ) {
    return { ok: false, error: "invalid-tombstones" };
  }

  return {
    ok: true,
    sourceVersion: 1,
    backup: {
      kind: WORKSPACE_BACKUP_KIND,
      version: WORKSPACE_BACKUP_VERSION,
      appVersion:
        typeof parsed.appVersion === "string"
          ? parsed.appVersion
          : RELEASE.version,
      exportedAt:
        typeof parsed.exportedAt === "string"
          ? parsed.exportedAt
          : new Date().toISOString(),
      workspace: canonicalWorkspace(parsed.workspace),
      tombstones: parsed.tombstones,
      settings: mergeStoredSettings(parsed.settings as Partial<TapySettings>),
    },
  };
}

export function applyWorkspaceBackup(backup: WorkspaceBackupV1): void {
  clearWorkspaceLoadIssue();
  replaceTombstoneRecords(backup.tombstones);
  updateSettings(backup.settings);
  // Import ist ein neuer Write: die Revision wird monoton fortgeschrieben,
  // die Backup-Revision bleibt als Basis erhalten.
  commitWorkspaceState(canonicalWorkspace(backup.workspace), { replace: true });
}
