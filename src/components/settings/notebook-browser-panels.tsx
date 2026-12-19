"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/settings-store";
import type { NotebookSessionState } from "@/lib/notebook/notebook-session";
import {
  createEmptyBrowserNotebook,
  migrateWorkspaceToBrowserStorage,
  openBrowserNotebook,
} from "@/lib/notebook/notebook-session";

/**
 * Local (no active notebook) actions for browsers without folder access, and
 * the reopen action when a browser-stored notebook already exists.
 */
export function NotebookBrowserLocalPanel({
  session,
  sheetCount,
}: {
  readonly session: NotebookSessionState;
  readonly sheetCount: number;
}): React.JSX.Element | null {
  const t = useT();
  if (session.phase !== "local") return null;
  const fallbackRuntime = session.runtime === "indexeddb";
  const browserNotebookAvailable = session.browserNotebookAvailable;
  if (!fallbackRuntime && !browserNotebookAvailable) return null;

  return (
    <div className="flex flex-col gap-2">
      {browserNotebookAvailable ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={session.busy}
          onClick={() => void openBrowserNotebook()}
        >
          {t("notebookOpenBrowserNotebook")}
        </Button>
      ) : null}
      {fallbackRuntime && !browserNotebookAvailable ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              disabled={session.busy}
              onClick={() => void migrateWorkspaceToBrowserStorage()}
            >
              {t("notebookMigrateBrowser")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={session.busy}
              onClick={() => void createEmptyBrowserNotebook()}
            >
              {t("notebookCreateBrowser")}
            </Button>
          </div>
          {sheetCount > 0 ? (
            <p className="text-ui text-muted-foreground">
              {t("notebookMigrateHint")}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
