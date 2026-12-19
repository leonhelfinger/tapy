"use client";

import * as React from "react";
import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { ALL_EXPORT_FORMATS } from "@/lib/auth/export-helpers";
import { getClientSnapshot } from "@/hooks/sheets/sheets-store";
import { showToast } from "@/components/ui/toast";
import { SheetDocument } from "@/types/sheets";
import { AppLocale, SUPPORTED_LOCALE_OPTIONS, TranslateFn } from "@/lib/i18n";
import { accountsEnabled } from "@/lib/features";
import {
  TapySettings,
  TrashRetentionSetting,
  toggleExportFormat,
  updateSettings,
  useT,
} from "@/lib/settings-store";
import { CloudSyncSettingsSection } from "@/components/settings/cloud-sync-settings-section";
import {
  applyWorkspaceBackup,
  parseWorkspaceBackup,
} from "@/lib/workspace-backup";
import {
  formatBackupTime,
  triggerBackupDownload,
} from "@/components/settings/backup-actions";
import { SheetbooksOverviewCard } from "@/components/settings/sheetbooks-overview-card";
import { NotebookSettingsSection } from "@/components/settings/notebook-settings-section";
import {
  SelectOptionEntry,
  SettingsGroupSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";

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
  const [importError, setImportError] = React.useState<string | null>(null);
  const handleBackupNow = (): void => {
    void triggerBackupDownload(getClientSnapshot(), settings);
  };
  const handleImportBackup = async (file: File): Promise<void> => {
    setImportError(null);
    try {
      const result = parseWorkspaceBackup(await file.text());
      if (!result.ok) {
        setImportError(t("backupImportInvalid"));
        return;
      }
      applyWorkspaceBackup(result.backup);
      showToast(t("backupImportSuccess"));
    } catch {
      setImportError(t("backupImportInvalid"));
    }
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
        onImportBackup={(file) => void handleImportBackup(file)}
        importError={importError}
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
      <NotebookSettingsSection />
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
