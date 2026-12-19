"use client";

import * as React from "react";
import { AlertTriangleIcon, FolderOpenIcon } from "lucide-react";
import { useNotebookSession } from "@/hooks/use-notebook-session";
import { useTranslations } from "@/lib/settings-store";

/**
 * A single quiet row under the sidebar header. No dashboard chrome: just the
 * active notebook's folder name, or an amber hint when it needs attention.
 */
export function NotebookSidebarIndicator({
  onOpenSettings,
}: {
  readonly onOpenSettings: () => void;
}): React.JSX.Element | null {
  const session = useNotebookSession();
  const translations = useTranslations();
  if (!session.supported) return null;
  if (
    session.phase !== "active" &&
    session.phase !== "relink" &&
    session.phase !== "unavailable"
  ) {
    return null;
  }
  const needsAttention = session.phase !== "active";
  const label = needsAttention
    ? session.phase === "relink"
      ? translations.notebookRelinkTitle
      : translations.notebookTemporaryTitle
    : translations.notebookActive;
  const folderName =
    session.folderName ?? session.folderPath ?? translations.notebookTitle;
  return (
    <div className="px-3 pt-1.5">
      <button
        type="button"
        onClick={onOpenSettings}
        title={session.folderPath ?? folderName}
        aria-label={`${label}: ${folderName}`}
        data-testid="notebook-sidebar-indicator"
        className="flex h-6 w-full min-w-0 items-center gap-1.5 rounded-md px-2 text-meta text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
      >
        {needsAttention ? (
          <AlertTriangleIcon className="size-3.5 shrink-0 text-amber-500" />
        ) : (
          <FolderOpenIcon className="size-3.5 shrink-0" />
        )}
        <span className="truncate">{folderName}</span>
        {!needsAttention ? (
          <span
            aria-hidden="true"
            className="ms-auto size-1.5 shrink-0 rounded-full bg-emerald-500"
          />
        ) : null}
      </button>
    </div>
  );
}
