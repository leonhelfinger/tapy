"use client";

import * as React from "react";
import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { ALL_EXPORT_FORMATS } from "@/lib/auth/export-helpers";
import {
  AppLocale,
  SUPPORTED_LOCALE_OPTIONS,
  TranslateFn,
  createTranslator,
} from "@/lib/i18n";
import { showToast } from "@/components/ui/toast";
import { accountsEnabled } from "@/lib/features";
import { isDesktop, saveFileNative } from "@/lib/desktop/desktop-bridge";
import {
  TapySettings,
  TrashRetentionSetting,
  toggleExportFormat,
  updateSettings,
  useT,
} from "@/lib/settings-store";
import { CloudSyncSettingsSection } from "@/components/settings/cloud-sync-settings-section";
import { SheetDocument } from "@/types/sheets";
import { SheetbooksOverviewCard } from "@/components/settings/sheetbooks-overview-card";
import {
  SelectOptionEntry,
  SettingsGroupSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";
import {
  BehaviorSettingsPage,
  EditingSettingsPage,
  buildAnswerClickOptions,
  buildOnLaunchOptions,
  buildSortSheetsOptions,
} from "@/components/settings/editing-behavior-pages";

export {
  BehaviorSettingsPage,
  EditingSettingsPage,
  buildAnswerClickOptions,
  buildOnLaunchOptions,
  buildSortSheetsOptions,
};

function buildTrashRetentionOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<TrashRetentionSetting>> {
  return [
    { value: "immediate", label: t("settings.general.retentionImmediate") },
    { value: "7d", label: t("settings.general.retention7Days") },
    { value: "30d", label: t("settings.general.retention30Days") },
    { value: "90d", label: t("settings.general.retention90Days") },
    { value: "never", label: t("settings.general.retentionNever") },
  ];
}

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
  sheets: ReadonlyArray<SheetDocument>,
  settings: TapySettings
): Promise<void> {
  const t = createTranslator(settings.language);
  try {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), sheets, settings },
      null,
      2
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

function formatBackupTime(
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

export function GeneralSettingsPage({
  settings,
  sheets,
  onResetSheets,
}: {
  readonly settings: TapySettings;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly onResetSheets: () => void;
}): React.JSX.Element {
  const t = useT();
  const retentionOptions = React.useMemo(
    () => buildTrashRetentionOptions(t),
    [t]
  );
  const handleBackupNow = (): void => {
    void triggerBackupDownload(sheets, settings);
  };

  return (
    <div className="flex flex-col gap-5">
      <SettingsGroupSection>
        <SettingsSelectRow<AppLocale>
          title={t("settings.general.languageTitle")}
          description={t("settings.general.languageDescription")}
          value={settings.language}
          options={SUPPORTED_LOCALE_OPTIONS}
          onValueChange={(nextLocale) =>
            updateSettings({ language: nextLocale })
          }
        />
        <Separator />
        <SettingsSelectRow<TrashRetentionSetting>
          title={t("settings.general.trashRetentionTitle")}
          description={t("settings.general.trashRetentionDescription")}
          value={settings.trashRetention}
          options={retentionOptions}
          onValueChange={(nextRetention) =>
            updateSettings({ trashRetention: nextRetention })
          }
        />
      </SettingsGroupSection>
      <SheetbooksOverviewCard
        sheetsCount={sheets.length}
        t={t}
        onExportBackup={handleBackupNow}
        onResetSheets={onResetSheets}
      />
      {accountsEnabled && (
        <SettingsGroupSection
          heading={
            settings.language === "en"
              ? "Export Preferences"
              : "Bevorzugte Export-Formate"
          }
        >
          <div className="flex flex-col gap-2.5">
            <span className="text-ui text-muted-foreground">
              {settings.language === "en"
                ? "Select which formats are available for exports:"
                : "Wähle aus, welche Formate für Exporte zur Verfügung stehen:"}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {ALL_EXPORT_FORMATS.map((fmt) => {
                const isChecked = settings.preferredExportFormats.includes(
                  fmt.id
                );
                return (
                  <label
                    key={fmt.id}
                    className="flex items-center gap-2.5 rounded-md border border-hairline bg-chip-surface px-3 py-2 text-ui font-medium cursor-pointer transition-colors hover:bg-surface-hover"
                  >
                    <Checkbox
                      checked={isChecked}
                      onCheckedChange={() => toggleExportFormat(fmt.id)}
                    />
                    <span className="text-foreground">{fmt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </SettingsGroupSection>
      )}
      <CloudSyncSettingsSection settings={settings} t={t} />
      <SettingsGroupSection heading={t("settings.general.backupsHeading")}>
        <SettingsSwitchRow
          title={t("settings.general.autoBackupsTitle")}
          description={t("settings.general.autoBackupsDescription")}
          checked={settings.autoBackups}
          onCheckedChange={(checked) =>
            updateSettings({ autoBackups: checked })
          }
        />
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <span className="text-ui text-muted-foreground">
            {formatBackupTime(settings.lastBackupAt, settings.language, t)}
          </span>
          <Button variant="secondary" size="sm" onClick={handleBackupNow}>
            <DownloadIcon data-icon="inline-start" />
            {t("settings.general.makeBackupNow")}
          </Button>
        </div>
      </SettingsGroupSection>
    </div>
  );
}
