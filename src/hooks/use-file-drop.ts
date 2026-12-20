"use client";

import * as React from "react";

export interface FileDropHandlers {
  readonly isDragOver: boolean;
  readonly handleDragOver: (event: React.DragEvent) => void;
  readonly handleDragLeave: (event: React.DragEvent) => void;
  readonly handleDrop: (event: React.DragEvent) => void;
}

export interface UseFileDropArgs {
  readonly onDropFile?: (
    fileName: string,
    content: string,
    folderId?: string
  ) => void;
  readonly fallbackSheetFolderId: string | undefined;
  readonly onCreateSheet: (folderId?: string) => void;
  readonly onContentChange: (content: string) => void;
  readonly onUnsupportedFiles?: (fileNames: ReadonlyArray<string>) => void;
}

const TEXT_DROP_EXTENSIONS = new Set([
  "tapy",
  "txt",
  "md",
  "markdown",
  "csv",
  "tsv",
  "json",
]);

/**
 * Only text and .tapy files are meaningful here. Calling `file.text()` on an
 * image, archive or DMG used to import its binary bytes as a sheet; reject
 * those before reading instead.
 */
export function isSupportedDropFile(
  file: Pick<File, "name" | "type">
): boolean {
  const name = file.name.toLowerCase();
  const extension = name.includes(".")
    ? name.slice(name.lastIndexOf(".") + 1)
    : "";
  return (
    TEXT_DROP_EXTENSIONS.has(extension) || file.type.startsWith("text/")
  );
}

/* Datei aufs Fenster ziehen: mit Ziel landet der Text im Sheet, ohne Ziel in
   einem neuen Sheet mit dem Dateinamen als Titel. Der akzentuierte Rahmen
   haengt am `isDragOver`-Zustand, der nur bei echten Datei-Zuegen steht. */
export function useFileDrop(args: UseFileDropArgs): FileDropHandlers {
  const [isDragOver, setIsDragOver] = React.useState<boolean>(false);

  const handleDragOver = React.useCallback((event: React.DragEvent) => {
    if (event.dataTransfer?.types?.includes("Files")) {
      event.preventDefault();
      setIsDragOver(true);
    }
  }, []);

  const handleDragLeave = React.useCallback((event: React.DragEvent) => {
    if (event.currentTarget.contains(event.relatedTarget as Node)) return;
    setIsDragOver(false);
  }, []);

  const handleDrop = React.useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      setIsDragOver(false);
      const files = event.dataTransfer?.files;
      if (!files || files.length === 0) return;
      const allFiles = Array.from(files);
      const acceptedFiles = allFiles.filter(isSupportedDropFile);
      const rejectedFiles = allFiles.filter(
        (file) => !isSupportedDropFile(file)
      );
      if (rejectedFiles.length > 0) {
        args.onUnsupportedFiles?.(rejectedFiles.map((file) => file.name));
      }
      if (acceptedFiles.length === 0) return;

      void (async () => {
        for (const file of acceptedFiles) {
          let text: string;
          try {
            text = await file.text();
          } catch {
            continue;
          }
          const fileName =
            file.name.replace(/\.[^/.]+$/, "") || file.name;
          if (args.onDropFile) {
            args.onDropFile(fileName, text, args.fallbackSheetFolderId);
            continue;
          }
          args.onCreateSheet(args.fallbackSheetFolderId);
          args.onContentChange(text);
        }
      })();
    },
    [args]
  );

  return { isDragOver, handleDragOver, handleDragLeave, handleDrop };
}
