"use client";

import * as React from "react";

export interface FileDropHandlers {
  readonly isDragOver: boolean;
  readonly handleDragOver: (event: React.DragEvent) => void;
  readonly handleDragLeave: (event: React.DragEvent) => void;
  readonly handleDrop: (event: React.DragEvent) => void;
}

export interface UseFileDropArgs {
  readonly onDropFile?: (fileName: string, content: string) => void;
  readonly fallbackSheetFolderId: string | undefined;
  readonly onCreateSheet: (folderId?: string) => void;
  readonly onContentChange: (content: string) => void;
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
      const file = files[0];
      const fileName = file.name.replace(/\.[^/.]+$/, "");
      void file.text().then((text) => {
        if (args.onDropFile) {
          args.onDropFile(fileName, text);
          return;
        }
        args.onCreateSheet(args.fallbackSheetFolderId);
        args.onContentChange(text);
      });
    },
    [args]
  );

  return { isDragOver, handleDragOver, handleDragLeave, handleDrop };
}
