"use client";

import * as React from "react";
import { useWorkspaceSnapshotReady } from "@/hooks/use-sheets";

/* Mit null Sheets gibt es keine Karte mit Inhalt: „Meine Sheets" oeffnet sich
   als aktiver Tab (§6j, einzige Ausnahme zu „Ansicht wird nicht
   wiederhergestellt"). Das passiert einmal pro Null-Uebergang, damit ein
   bewusstes Schliessen per × nicht sofort wieder aufgerissen wird. */
export function useOpenViewWhenEmpty(
  activeSheetId: string | null,
  openMySheets: () => void
): void {
  const isReady = useWorkspaceSnapshotReady();
  const previousActiveId = React.useRef<string | null>(null);
  const autoOpened = React.useRef<boolean>(false);

  React.useEffect(() => {
    const wasActive = previousActiveId.current !== null;
    previousActiveId.current = activeSheetId;
    if (activeSheetId !== null) {
      autoOpened.current = false;
      return;
    }
    if (!isReady) return;
    if (!wasActive && autoOpened.current) return;
    autoOpened.current = true;
    openMySheets();
  }, [activeSheetId, isReady, openMySheets]);
}
