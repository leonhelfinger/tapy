"use client";

import * as React from "react";
import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/settings-store";
import type { NotebookSessionState } from "@/lib/notebook/notebook-session";
import {
  checkNotebookNow,
  chooseNotebookFolder,
  createEmptyNotebookInPendingFolder,
  migrateWorkspaceToPendingFolder,
  openPendingNotebook,
  retryActiveNotebook,
  switchToLocalStorage,
} from "@/lib/notebook/notebook-session";

export function NotebookPendingPanel({
  session,
  sheetCount,
}: {
  readonly session: NotebookSessionState;
  readonly sheetCount: number;
}): React.JSX.Element | null {
  const t = useT();

  if (session.phase !== "pending-folder" || !session.pendingFolderPath) {
    return null;
  }
  const hasManifest = session.pendingHasManifest === true;
  return (
    <div className="flex flex-col gap-2 rounded-md border border-hairline bg-chip-surface px-3 py-2.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ui font-medium text-foreground">
          {session.pendingFolderName}
        </span>
        <span className="truncate font-mono text-meta text-muted-foreground">
          {session.pendingFolderPath}
        </span>
      </div>
      <p className="text-ui text-muted-foreground">
        {hasManifest ? t("notebookPendingExisting") : t("notebookPendingEmpty")}
      </p>
      {!hasManifest && sheetCount > 0 ? (
        <p className="text-ui text-muted-foreground">
          {t("notebookMigrateHint")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {hasManifest ? (
          <Button
            size="sm"
            disabled={session.busy}
            onClick={() => void openPendingNotebook()}
          >
            {t("notebookOpen")}
          </Button>
        ) : (
          <>
            <Button
              size="sm"
              disabled={session.busy}
              onClick={() => void migrateWorkspaceToPendingFolder()}
            >
              {t("notebookMigrate")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={session.busy}
              onClick={() => void createEmptyNotebookInPendingFolder()}
            >
              {t("notebookCreateEmpty")}
            </Button>
          </>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={session.busy}
          onClick={() =>
            void chooseNotebookFolder({ title: t("notebookChooseFolder") })
          }
        >
          {t("notebookChooseFolder")}
        </Button>
      </div>
    </div>
  );
}

export function NotebookActivePanel({
  session,
}: {
  readonly session: NotebookSessionState;
}): React.JSX.Element | null {
  const t = useT();

  if (session.phase !== "active") return null;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-chip-surface px-2 py-0.5 text-chip text-foreground">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          {t("notebookActive")}
        </span>
        <span className="truncate text-ui font-medium text-foreground">
          {session.folderName}
        </span>
      </div>
      <span className="truncate font-mono text-meta text-muted-foreground">
        {session.folderPath}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={session.busy}
          onClick={() => void checkNotebookNow()}
        >
          <RefreshCwIcon data-icon="inline-start" />
          {t("notebookCheckNow")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={session.busy}
          onClick={() => switchToLocalStorage()}
        >
          {t("notebookSwitchLocal")}
        </Button>
      </div>
      {session.conflicts.length > 0 ? (
        <div className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-ui">
          <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
          <span className="text-muted-foreground">
            {t("notebookConflictTitle")} ({session.conflicts.length}) —{" "}
            {t("notebookConflictDescription")}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function NotebookRecoveryPanel({
  session,
}: {
  readonly session: NotebookSessionState;
}): React.JSX.Element | null {
  const t = useT();

  if (session.phase !== "relink" && session.phase !== "unavailable") {
    return null;
  }
  const relink = session.phase === "relink";
  return (
    <div className="flex flex-col gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-ui">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <AlertTriangleIcon className="size-3.5 text-amber-500" />
        {relink ? t("notebookRelinkTitle") : t("notebookTemporaryTitle")}
      </span>
      <span className="text-muted-foreground">
        {relink
          ? t("notebookRelinkDescription")
          : t("notebookTemporaryDescription")}
      </span>
      {session.error ? (
        <span className="break-words text-meta text-muted-foreground">
          {session.error}
        </span>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={session.busy}
          onClick={() =>
            void chooseNotebookFolder({
              openExisting: true,
              title: t("notebookRelink"),
            })
          }
        >
          {t("notebookRelink")}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={session.busy}
          onClick={() => void retryActiveNotebook()}
        >
          {t("notebookRetry")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={session.busy}
          onClick={() => switchToLocalStorage()}
        >
          {t("notebookSwitchLocal")}
        </Button>
      </div>
    </div>
  );
}
