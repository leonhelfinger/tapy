"use client";

import * as React from "react";
import { AlertTriangleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/settings-store";
import type { NotebookSessionState } from "@/lib/notebook/notebook-session";
import {
  chooseNotebookFolder,
  reconnectNotebookFolder,
  retryActiveNotebook,
  switchToLocalStorage,
} from "@/lib/notebook/notebook-session";

export function NotebookRecoveryPanel({
  session,
}: {
  readonly session: NotebookSessionState;
}): React.JSX.Element | null {
  const t = useT();

  if (
    session.phase !== "relink" &&
    session.phase !== "reconnect" &&
    session.phase !== "unavailable"
  ) {
    return null;
  }
  const reconnect = session.phase === "reconnect";
  const relink = session.phase === "relink";
  const canChooseFolder =
    session.runtime !== "indexeddb" && session.runtime !== "unknown";
  const title = reconnect
    ? t("notebookReconnectTitle")
    : relink
      ? t("notebookRelinkTitle")
      : t("notebookTemporaryTitle");
  const description = reconnect
    ? t("notebookReconnectDescription")
    : relink
      ? t("notebookRelinkDescription")
      : t("notebookTemporaryDescription");
  const chooseHandler = (): void => {
    void chooseNotebookFolder({
      openExisting: true,
      title: t("notebookRelink"),
    });
  };
  return (
    <div
      data-testid="notebook-recovery-panel"
      data-recovery-state={session.phase}
      className="flex flex-col gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-ui"
    >
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <AlertTriangleIcon className="size-3.5 text-amber-500" />
        {title}
      </span>
      <span className="text-muted-foreground">{description}</span>
      {session.error ? (
        <span className="break-words text-meta text-muted-foreground">
          {session.error}
        </span>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {reconnect ? (
          <Button
            size="sm"
            disabled={session.busy}
            onClick={() => void reconnectNotebookFolder()}
          >
            {t("notebookReconnect")}
          </Button>
        ) : (
          <Button
            size="sm"
            disabled={session.busy}
            onClick={() => void retryActiveNotebook()}
          >
            {t("notebookRetry")}
          </Button>
        )}
        {canChooseFolder && !reconnect ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={session.busy}
            onClick={chooseHandler}
          >
            {t("notebookRelink")}
          </Button>
        ) : null}
        {reconnect && canChooseFolder ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={session.busy}
            onClick={chooseHandler}
          >
            {t("notebookRelink")}
          </Button>
        ) : null}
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
