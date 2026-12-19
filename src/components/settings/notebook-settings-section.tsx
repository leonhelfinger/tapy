"use client";

import * as React from "react";
import { DownloadIcon, FolderOpenIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";
import {
  NotebookActivePanel,
  NotebookPendingPanel,
  NotebookRecoveryPanel,
} from "@/components/settings/notebook-settings-panels";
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

  const handleChoose = (): void => {
    void chooseNotebookFolder({ title: t("notebookChooseFolder") });
  };
  const handleDownloadBackup = (): void => {
    void downloadWorkspaceRecovery(
      getClientSnapshot(),
      t("notebookDownloadBackup")
    );
  };

  const renderError = (): React.JSX.Element | null => {
    if (!session.error) return null;
    if (session.phase === "relink" || session.phase === "unavailable")
      return null;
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
        <span className="text-destructive break-words">{session.error}</span>
        <div>
          <Button variant="secondary" size="sm" onClick={handleDownloadBackup}>
            <DownloadIcon data-icon="inline-start" />
            {t("notebookDownloadBackup")}
          </Button>
        </div>
      </div>
    );
  };

  const renderChoose = (): React.JSX.Element => (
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
  );

  return (
    <SettingsGroupSection heading={t("notebookTitle")}>
      <div
        data-testid="notebook-settings-section"
        className="flex flex-col gap-2.5"
      >
        <p className="text-ui text-muted-foreground">
          {t("notebookDescription")}
        </p>
        {!session.supported ? (
          <p className="text-ui text-muted-foreground">
            {t("notebookDesktopOnly")}
          </p>
        ) : (
          <>
            {renderError()}
            <NotebookRecoveryPanel session={session} />
            <NotebookActivePanel session={session} />
            <NotebookPendingPanel session={session} sheetCount={sheetCount} />
            {session.phase !== "active" &&
            session.phase !== "pending-folder" &&
            session.phase !== "relink" &&
            session.phase !== "unavailable"
              ? renderChoose()
              : null}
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
        )}
      </div>
    </SettingsGroupSection>
  );
}
