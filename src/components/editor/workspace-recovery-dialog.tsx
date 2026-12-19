"use client";

import * as React from "react";
import { AlertTriangleIcon, DownloadIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { showToast } from "@/components/ui/toast";
import { useWorkspaceLoadIssue } from "@/hooks/use-sheets";
import { resetToDefaultSheetsAction } from "@/hooks/sheets/sheets-crud-actions";
import { useT } from "@/lib/settings-store";
import { downloadRawWorkspaceBackup } from "@/lib/workspace-recovery";

/**
 * Blockiert die Oberfläche, wenn der gespeicherte Workspace nicht gelesen
 * werden kann. Die korrupten Rohdaten bleiben erhalten, bis der Nutzer sie
 * gesichert oder ausdrücklich zurückgesetzt hat.
 */
export function WorkspaceRecoveryDialog(): React.JSX.Element | null {
  const issue = useWorkspaceLoadIssue();
  const t = useT();
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [isDownloaded, setIsDownloaded] = React.useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = React.useState(false);

  if (issue === null) return null;

  const handleDownload = async (): Promise<void> => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const ok = await downloadRawWorkspaceBackup(
        issue.raw,
        t("settings.general.backupSaveTitle")
      );
      if (ok) {
        setIsDownloaded(true);
        showToast(t("persistenceWarningDownloaded"));
      } else {
        showToast(t("persistenceWarningDownloadFailed"));
      }
    } catch {
      showToast(t("persistenceWarningDownloadFailed"));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <>
      <Dialog open onOpenChange={() => undefined}>
        <DialogContent
          showCloseButton={false}
          data-testid="workspace-recovery-dialog"
          className="sm:max-w-lg"
        >
          <DialogHeader>
            <div className="flex items-center gap-2">
              <AlertTriangleIcon className="size-4 shrink-0 text-amber-500" />
              <DialogTitle>{t("workspaceRecoveryTitle")}</DialogTitle>
            </div>
            <DialogDescription>
              {t("workspaceRecoveryDescription")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              onClick={() => void handleDownload()}
              disabled={isDownloading}
            >
              <DownloadIcon data-icon="inline-start" />
              {isDownloaded
                ? t("persistenceWarningDownloaded")
                : t("workspaceRecoveryDownloadRaw")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsConfirmOpen(true)}
            >
              <RotateCcwIcon data-icon="inline-start" />
              {t("settings.general.resetWorkspace")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("settings.general.resetWorkspaceTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.general.resetWorkspaceDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                resetToDefaultSheetsAction();
                setIsConfirmOpen(false);
              }}
            >
              {t("settings.general.resetWorkspace")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
