"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { DownloadIcon, UploadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import { useT } from "@/lib/settings-store";
import type { NotebookSessionState } from "@/lib/notebook/notebook-session";
import {
  exportActiveNotebookZip,
  importNotebookZipToBrowser,
} from "@/lib/notebook/notebook-session";
import { downloadNotebookZip } from "@/lib/notebook/notebook-zip";

interface ZipActionError {
  readonly action: "export" | "import";
  readonly message: string;
}

/**
 * Web-only ZIP bridge. Import always targets browser IndexedDB (validated
 * before replacement) and never modifies a folder-backed notebook.
 */
export function NotebookZipControls({
  session,
}: {
  readonly session: NotebookSessionState;
}): React.JSX.Element | null {
  const t = useT();
  const fileInput = React.useRef<HTMLInputElement>(null);
  const [action, setAction] = React.useState<"export" | "import" | null>(null);
  const [error, setError] = React.useState<ZipActionError | null>(null);

  if (session.runtime === "tauri" || session.runtime === "unknown") return null;
  const canExport = session.phase === "active";
  const disabled = action !== null || session.busy;

  const handleExport = async (): Promise<void> => {
    setError(null);
    setAction("export");
    try {
      const result = await exportActiveNotebookZip();
      if (!result.ok) {
        setError({ action: "export", message: result.error });
        return;
      }
      downloadNotebookZip(result.bytes, result.fileName);
    } finally {
      setAction(null);
    }
  };

  const handleImport = async (
    event: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setAction("import");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const result = await importNotebookZipToBrowser(bytes);
      if (!result.ok) {
        setError({ action: "import", message: result.error });
        return;
      }
      showToast(t("notebookImportSuccess"));
    } finally {
      setAction(null);
    }
  };

  return (
    <div
      data-testid="notebook-zip-controls"
      className="flex flex-col gap-1.5 border-t border-hairline pt-2.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        {canExport ? (
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={() => void handleExport()}
          >
            <DownloadIcon data-icon="inline-start" />
            {t("notebookExportZip")}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          size="sm"
          disabled={disabled}
          onClick={() => fileInput.current?.click()}
        >
          <UploadIcon data-icon="inline-start" />
          {t("notebookImportZip")}
        </Button>
        {typeof document !== "undefined"
          ? createPortal(
              <input
                ref={fileInput}
                data-testid="notebook-zip-input"
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(event) => void handleImport(event)}
              />,
              document.body
            )
          : null}
      </div>
      <p className="text-meta text-muted-foreground">
        {t("notebookImportHint")}
      </p>
      {error ? (
        <div
          role="alert"
          data-testid="notebook-zip-error"
          className="break-words rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-meta text-destructive"
        >
          {error.action === "import"
            ? `${t("notebookImportFailed")} ${error.message}`
            : `${t("notebookZipFailed")} ${error.message}`}
        </div>
      ) : null}
    </div>
  );
}
