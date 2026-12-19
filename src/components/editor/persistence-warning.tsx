"use client";

import * as React from "react";
import { AlertTriangleIcon, DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import { usePersistenceStatus } from "@/hooks/use-sheets";
import { getClientSnapshot } from "@/hooks/sheets/sheets-store";
import { useT } from "@/lib/settings-store";
import { downloadWorkspaceRecovery } from "@/lib/workspace-recovery";

/**
 * Bleibt sichtbar, bis wieder erfolgreich persistiert wurde. Anders als ein
 * Toast verschwindet sie nicht nach einigen Sekunden — die betroffenen
 * Änderungen liegen sonst nur im Speicher dieses Tabs.
 */
export function PersistenceWarning(): React.JSX.Element | null {
  const status = usePersistenceStatus();
  const t = useT();
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [isDownloaded, setIsDownloaded] = React.useState(false);

  if (status === "saved") return null;

  const handleDownload = async (): Promise<void> => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const ok = await downloadWorkspaceRecovery(
        getClientSnapshot(),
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
    <div
      role="alert"
      data-testid="persistence-warning"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-ui text-foreground"
    >
      <AlertTriangleIcon className="size-4 shrink-0 text-amber-500" />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
        <span className="font-medium">{t("persistenceWarningTitle")}</span>
        <span className="min-w-0 text-muted-foreground">
          {t("persistenceWarningDescription")}
        </span>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => void handleDownload()}
        disabled={isDownloading}
        className="shrink-0"
      >
        <DownloadIcon data-icon="inline-start" />
        {isDownloaded
          ? t("persistenceWarningDownloaded")
          : t("persistenceWarningDownload")}
      </Button>
    </div>
  );
}
