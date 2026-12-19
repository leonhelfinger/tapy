"use client";

import * as React from "react";
import { DownloadIcon, FolderOpenIcon, HardDriveIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";
import {
  NotebookActivePanel,
  NotebookPendingPanel,
} from "@/components/settings/notebook-settings-panels";
import { NotebookRecoveryPanel } from "@/components/settings/notebook-recovery-panel";
import { NotebookBrowserLocalPanel } from "@/components/settings/notebook-browser-panels";
import { NotebookZipControls } from "@/components/settings/notebook-zip-controls";
import { showToast } from "@/components/ui/toast";
import { useNotebookSession } from "@/hooks/use-notebook-session";
import { getClientSnapshot } from "@/hooks/sheets/sheets-store";
import {
  chooseNotebookFolder,
  clearLocalBackup,
  restoreLocalBackup,
} from "@/lib/notebook/notebook-session";
import { useT } from "@/lib/settings-store";
import { downloadWorkspaceRecovery } from "@/lib/workspace-recovery";

export function NotebookSettingsSection(): React.JSX.Element {
  const t = useT();
  const session = useNotebookSession();
  const sheetCount = getClientSnapshot().sheets.length;
  const runtime = session.runtime;

  const handleChoose = (): void => {
    void chooseNotebookFolder({ title: t("notebookChooseFolder") });
  };
  const handleDownloadBackup = (): void => {
    void downloadWorkspaceRecovery(
      getClientSnapshot(),
      t("notebookDownloadBackup")
    );
  };

  const description =
    runtime === "tauri"
      ? t("notebookDescription")
      : runtime === "fsa"
        ? t("notebookFsaDescription")
        : runtime === "indexeddb"
          ? t("notebookFallbackDescription")
          : "";
  const showBrowserLabel =
    runtime !== "unknown" &&
    runtime !== "tauri" &&
    (runtime === "indexeddb" || session.backend === "indexeddb") &&
    !(session.phase === "active" && session.backend === "indexeddb");
  const showChoose =
    session.phase === "local" && (runtime === "tauri" || runtime === "fsa");

  const renderError = (): React.JSX.Element | null => {
    if (!session.error) return null;
    if (
      session.phase === "relink" ||
      session.phase === "reconnect" ||
      session.phase === "unavailable"
    ) {
      return null;
    }
    const migrationFailed = session.phase === "pending-folder" && !session.busy;
    return (
      <div
        role="alert"
        className="flex flex-col gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-ui"
      >
        {migrationFailed ? (
          <>
            <span className="font-medium text-destructive">
              {t("notebookMigrationFailed")}
            </span>
            <span className="text-muted-foreground">
              {t("notebookMigrationFailedDescription")}
            </span>
          </>
        ) : null}
        <span className="break-words text-destructive">{session.error}</span>
        <div>
          <Button variant="secondary" size="sm" onClick={handleDownloadBackup}>
            <DownloadIcon data-icon="inline-start" />
            {t("notebookDownloadBackup")}
          </Button>
        </div>
      </div>
    );
  };

  return (
    <SettingsGroupSection heading={t("notebookTitle")}>
      <div
        data-testid="notebook-settings-section"
        data-notebook-runtime={runtime}
        className="flex flex-col gap-2.5"
      >
        {description ? (
          <p className="text-ui text-muted-foreground">{description}</p>
        ) : null}
        {showBrowserLabel ? (
          <div
            data-testid="notebook-browser-storage-label"
            className="inline-flex w-fit items-center gap-1.5 rounded-md border border-hairline bg-chip-surface px-2.5 py-1 text-ui font-medium text-foreground"
          >
            <HardDriveIcon className="size-3.5 shrink-0 text-muted-foreground" />
            {t("notebookStoredInBrowser")}
          </div>
        ) : null}
        {runtime !== "unknown" ? (
          <>
            {renderError()}
            <NotebookRecoveryPanel session={session} />
            <NotebookActivePanel session={session} />
            <NotebookPendingPanel session={session} sheetCount={sheetCount} />
            {showChoose ? (
              <Button
                variant="secondary"
                size="sm"
                className="self-start"
                disabled={session.busy}
                onClick={handleChoose}
              >
                <FolderOpenIcon data-icon="inline-start" />
                {t("notebookChooseFolder")}
              </Button>
            ) : null}
            <NotebookBrowserLocalPanel
              session={session}
              sheetCount={sheetCount}
            />
            <NotebookZipControls session={session} />
            {session.localBackupAvailable ? (
              <div className="flex flex-col gap-1.5 border-t border-hairline pt-2.5">
                <span className="text-ui text-muted-foreground">
                  {t("notebookBackupSaved")}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const restored = restoreLocalBackup();
                      if (!restored) showToast(t("notebookConflictFailed"));
                    }}
                  >
                    {t("notebookRestoreBackup")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => clearLocalBackup()}
                  >
                    {t("notebookClearBackup")}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </SettingsGroupSection>
  );
}
