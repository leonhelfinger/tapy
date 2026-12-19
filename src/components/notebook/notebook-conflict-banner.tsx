"use client";

import * as React from "react";
import { AlertTriangleIcon, EyeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { showToast } from "@/components/ui/toast";
import { useNotebookSession } from "@/hooks/use-notebook-session";
import { getClientSnapshot } from "@/hooks/sheets/sheets-store";
import type { ConflictCopyInfo } from "@/lib/notebook/notebook-manifest";
import {
  archiveNotebookConflict,
  keepMineForConflict,
  previewNotebookConflict,
  applyConflictCopy,
} from "@/lib/notebook/notebook-session";
import { useT } from "@/lib/settings-store";
import type { TapyNote } from "@/lib/notebook/tapy-format";

function conflictSheetTitle(conflict: ConflictCopyInfo): string {
  return (
    getClientSnapshot().sheets.find((sheet) => sheet.id === conflict.sheetId)
      ?.title ?? conflict.sheetId
  );
}

/**
 * Quiet, persistent banner for unresolved `.tapy/conflicts/` copies. Never
 * archives or deletes a conflict automatically — every action is explicit.
 */
export function NotebookConflictBanner(): React.JSX.Element | null {
  const t = useT();
  const session = useNotebookSession();
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<{
    readonly conflict: ConflictCopyInfo;
    readonly note: TapyNote;
  } | null>(null);

  if (session.conflicts.length === 0) return null;

  const openPreview = async (conflict: ConflictCopyInfo): Promise<void> => {
    const result = await previewNotebookConflict(conflict.path);
    if (result.ok) setPreview({ conflict, note: result.note });
    else showToast(t("notebookConflictFailed"));
  };

  const runAction = async (
    conflict: ConflictCopyInfo,
    action: () => Promise<boolean>,
    archived?: boolean
  ): Promise<void> => {
    if (busyKey !== null) return;
    setBusyKey(conflict.path);
    try {
      const ok = await action();
      if (!ok) showToast(t("notebookConflictFailed"));
      else if (archived) showToast(t("notebookConflictArchived"));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div
      data-testid="notebook-conflict-banner"
      role="status"
      className="mx-2 mt-2 flex flex-col gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-ui"
    >
      {session.conflicts.map((conflict) => {
        const title = conflictSheetTitle(conflict);
        const isBusy = busyKey === conflict.path;
        return (
          <div
            key={conflict.path}
            className="flex flex-wrap items-center gap-2 text-ui"
          >
            <AlertTriangleIcon className="size-3.5 shrink-0 text-amber-500" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-medium text-foreground">
                {t("notebookConflictTitle")} · {title}
              </span>
              <span className="text-muted-foreground">
                {t("notebookConflictDescription")}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Button
                variant="ghost"
                size="xs"
                disabled={isBusy}
                onClick={() => void openPreview(conflict)}
              >
                <EyeIcon data-icon="inline-start" />
                {t("notebookConflictView")}
              </Button>
              <Button
                variant="secondary"
                size="xs"
                disabled={isBusy}
                onClick={() =>
                  void runAction(conflict, () =>
                    keepMineForConflict(conflict.sheetId, conflict.path)
                  )
                }
              >
                {t("notebookConflictKeepMine")}
              </Button>
              <Button
                variant="secondary"
                size="xs"
                disabled={isBusy}
                onClick={() =>
                  void runAction(conflict, () =>
                    applyConflictCopy(conflict.sheetId, conflict.path)
                  )
                }
              >
                {t("notebookConflictUseCopy")}
              </Button>
              <Button
                variant="ghost"
                size="xs"
                disabled={isBusy}
                onClick={() =>
                  void runAction(
                    conflict,
                    () => archiveNotebookConflict(conflict.path),
                    true
                  )
                }
              >
                {t("notebookConflictArchive")}
              </Button>
            </div>
          </div>
        );
      })}

      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("notebookConflictPreviewTitle")}</DialogTitle>
            <DialogDescription>{preview?.note.title ?? ""}</DialogDescription>
          </DialogHeader>
          <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-md border border-hairline bg-chip-surface p-3 font-mono text-meta text-foreground">
            {preview?.note.body ?? ""}
          </pre>
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPreview(null)}
            >
              {t("cancel")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
