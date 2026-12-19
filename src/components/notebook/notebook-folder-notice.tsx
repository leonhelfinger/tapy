"use client";

import * as React from "react";
import { AlertTriangleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotebookSession } from "@/hooks/use-notebook-session";
import {
  chooseNotebookFolder,
  retryActiveNotebook,
  switchToLocalStorage,
} from "@/lib/notebook/notebook-session";
import { useT } from "@/lib/settings-store";

/** Quiet persistent recovery prompt when the folder moved or is temporarily unavailable. */
export function NotebookFolderNotice(): React.JSX.Element | null {
  const t = useT();
  const session = useNotebookSession();
  const needsRelink = session.phase === "relink";
  const needsTemporary =
    session.phase === "unavailable" ||
    (session.phase === "active" && session.error !== null);
  if (!needsRelink && !needsTemporary) return null;

  return (
    <div
      role="status"
      data-testid="notebook-folder-notice"
      className="mx-2 mt-2 flex flex-wrap items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-ui"
    >
      <AlertTriangleIcon className="size-3.5 shrink-0 text-amber-500" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium text-foreground">
          {needsRelink ? t("notebookRelinkTitle") : t("notebookTemporaryTitle")}
        </span>
        <span className="text-muted-foreground">
          {needsRelink
            ? t("notebookRelinkDescription")
            : t("notebookTemporaryDescription")}
        </span>
        {session.error ? (
          <span className="truncate text-meta text-muted-foreground">
            {session.error}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {needsRelink ? (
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
