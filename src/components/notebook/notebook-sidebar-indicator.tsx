"use client";

import * as React from "react";
import { AlertTriangleIcon, FolderOpenIcon, HardDriveIcon } from "lucide-react";
import { useNotebookSession } from "@/hooks/use-notebook-session";
import { useTranslations } from "@/lib/settings-store";

/**
 * A single quiet row under the sidebar header: active folder name, browser
 * storage status (without a sync dot), or an amber reconnect hint.
 */
export function NotebookSidebarIndicator({
  onOpenSettings,
}: {
  readonly onOpenSettings: () => void;
}): React.JSX.Element | null {
  const session = useNotebookSession();
  const translations = useTranslations();
  if (!session.initialized) return null;
  if (
    session.phase !== "active" &&
    session.phase !== "relink" &&
    session.phase !== "reconnect" &&
    session.phase !== "unavailable"
  ) {
    return null;
  }
  const needsAttention = session.phase !== "active";
  const isBrowserStored = !needsAttention && session.backend === "indexeddb";
  const attentionLabel =
    session.phase === "reconnect"
      ? translations.notebookReconnectTitle
      : session.phase === "relink"
        ? translations.notebookRelinkTitle
        : translations.notebookTemporaryTitle;
  const label = needsAttention
    ? attentionLabel
    : isBrowserStored
      ? translations.notebookStoredInBrowser
      : translations.notebookActive;
  const folderName =
    session.folderName ?? session.folderPath ?? translations.notebookTitle;
  const text = isBrowserStored
    ? translations.notebookStoredInBrowser
    : folderName;
  const title = isBrowserStored
    ? translations.notebookStoredInBrowser
    : (session.folderPath ?? folderName);
  return (
    <div className="px-3 pt-1.5">
      <button
        type="button"
        onClick={onOpenSettings}
        title={title}
        aria-label={`${label}: ${text}`}
        data-testid="notebook-sidebar-indicator"
        data-notebook-backend={session.backend ?? "none"}
        className="flex h-6 w-full min-w-0 items-center gap-1.5 rounded-md px-2 text-meta text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
      >
        {needsAttention ? (
          <AlertTriangleIcon className="size-3.5 shrink-0 text-amber-500" />
        ) : isBrowserStored ? (
          <HardDriveIcon className="size-3.5 shrink-0" />
        ) : (
          <FolderOpenIcon className="size-3.5 shrink-0" />
        )}
        <span className="truncate">{text}</span>
        {!needsAttention && !isBrowserStored ? (
          <span
            aria-hidden="true"
            className="ms-auto size-1.5 shrink-0 rounded-full bg-emerald-500"
          />
        ) : null}
      </button>
    </div>
  );
}
