"use client";

import * as React from "react";
import { AlertTriangleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotebookSession } from "@/hooks/use-notebook-session";
import {
  chooseNotebookFolder,
  reconnectNotebookFolder,
  retryActiveNotebook,
  switchToLocalStorage,
} from "@/lib/notebook/notebook-session";
import { useT } from "@/lib/settings-store";

/** Quiet persistent prompt for reconnect/relink/temporary-unavailable states. */
export function NotebookFolderNotice(): React.JSX.Element | null {
  const t = useT();
  const session = useNotebookSession();
  const needsReconnect = session.phase === "reconnect";
  const needsRelink = session.phase === "relink";
  const needsTemporary =
    session.phase === "unavailable" ||
    (session.phase === "active" && session.error !== null);
  if (!needsReconnect && !needsRelink && !needsTemporary) return null;

  const title = needsReconnect
    ? t("notebookReconnectTitle")
    : needsRelink
      ? t("notebookRelinkTitle")
      : t("notebookTemporaryTitle");
  const description = needsReconnect
    ? t("notebookReconnectDescription")
    : needsRelink
      ? t("notebookRelinkDescription")
      : t("notebookTemporaryDescription");

  return (
    <div
      role="status"
      data-testid="notebook-folder-notice"
      data-notice-state={session.phase}
      className="mx-2 mt-2 flex flex-wrap items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-ui"
    >
      <AlertTriangleIcon className="size-3.5 shrink-0 text-amber-500" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium text-foreground">{title}</span>
        <span className="text-muted-foreground">{description}</span>
        {session.error ? (
          <span className="truncate text-meta text-muted-foreground">
            {session.error}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {needsReconnect ? (
          <Button
            size="sm"
            variant="secondary"
            disabled={session.busy}
            onClick={() => void reconnectNotebookFolder()}
          >
            {t("notebookReconnect")}
          </Button>
        ) : needsRelink ? (
          <Button
            size="sm"
            variant="secondary"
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
        ) : (
          <Button
            size="sm"
            variant="secondary"
            disabled={session.busy}
            onClick={() => void retryActiveNotebook()}
          >
            {t("notebookRetry")}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          disabled={session.busy}
          onClick={() => switchToLocalStorage()}
        >
          {t("notebookSwitchLocal")}
        </Button>
      </div>
    </div>
  );
}
