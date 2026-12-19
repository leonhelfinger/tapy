"use client";

import { AppLocale, TranslateFn, createTranslator } from "@/lib/i18n";
import { showToast } from "@/components/ui/toast";
import { loadTombstoneRecords } from "@/hooks/sheets/sheets-storage";
import {
  StoredWorkspaceState,
  TombstoneRecord,
} from "@/hooks/sheets/sheets-types";
import {
  createWorkspaceBackup,
  serializeWorkspaceBackup,
} from "@/lib/workspace-backup";
import { isDesktop, saveFileNative } from "@/lib/desktop/desktop-bridge";
import { TapySettings, updateSettings } from "@/lib/settings-store";
import { DEFAULT_FOLDERS, SheetDocument } from "@/types/sheets";

/**
 * Dateiname nach **lokalem** Datum. `toISOString()` nimmt UTC, dann heißt eine
 * Sicherung um 00:30 Uhr Ortszeit nach dem Vortag.
 */
export function buildBackupFileName(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `tapy-backup-${year}-${month}-${day}`;
}

/**
 * In der DMG-App schreibt ein `blob:`-Download nicht: wry bricht eine
 * Download-Navigation ohne `on_download`-Handler ab. Dort geht die Sicherung
 * über den nativen Speichern-Dialog; der Browser behält den `blob:`-Weg.
 * `lastBackupAt` wird nur gesetzt, wenn wirklich geschrieben wurde. Schlägt das
 * Schreiben fehl, sagt das ein Toast — stilles Verschlucken sähe wie ein toter
 * Knopf aus.
 */
export async function triggerBackupDownload(
  workspaceOrSheets: StoredWorkspaceState | ReadonlyArray<SheetDocument>,
  settings: TapySettings,
  tombstones: ReadonlyArray<TombstoneRecord> = loadTombstoneRecords()
): Promise<void> {
  const t = createTranslator(settings.language);
  try {
    const workspace: StoredWorkspaceState = Array.isArray(workspaceOrSheets)
      ? {
          sheets: workspaceOrSheets,
          folders: DEFAULT_FOLDERS,
          activeSheetId: workspaceOrSheets[0]?.id ?? null,
          viewMode: "list",
          openTabSheetIds: workspaceOrSheets[0]
            ? [workspaceOrSheets[0].id]
            : [],
          tags: [],
          revision: 0,
        }
      : (workspaceOrSheets as StoredWorkspaceState);
    // Alte Aufrufer durften nur ein Sheet-Array übergeben; der neue Export
    // enthält den vollständigen Workspace inklusive Ordner, Tags und Trash.
    const payload = serializeWorkspaceBackup(
      createWorkspaceBackup({ workspace, tombstones, settings })
    );
    const fileName = buildBackupFileName();

    if (isDesktop()) {
      const path = await saveFileNative({
        title: t("settings.general.backupSaveTitle"),
        defaultName: fileName,
        content: payload,
        extension: "json",
      });
      if (path) updateSettings({ lastBackupAt: Date.now() });
      return;
    }

    const blob = new Blob([payload], { type: "application/json" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${fileName}.json`;
    anchor.click();
    URL.revokeObjectURL(objectUrl);
    updateSettings({ lastBackupAt: Date.now() });
  } catch {
    // Der Fehler wird in der Oberfläche sichtbar, sonst wirkt der Knopf tot.
    showToast(t("settings.general.backupFailed"));
  }
}

export function formatBackupTime(
  lastBackupAt: number | null,
  locale: AppLocale,
  t: TranslateFn
): string {
  if (lastBackupAt === null) return t("settings.general.noBackupYet");
  const timeText = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(lastBackupAt));
  return `${t("settings.general.lastBackupTodayAt")} ${timeText}`;
}
