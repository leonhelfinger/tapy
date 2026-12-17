"use client";

import * as React from "react";

/* ⌘A markiert den aktiven Filter, Esc hebt auf — Linears Tastaturvertrag
   fuer Listen, ohne dass die Leiste den Fokus braucht. */
export function useMySheetsKeys(
  visibleIds: ReadonlyArray<string>,
  onSelectAll: () => void,
  onClear: () => void
): void {
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClear();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        onSelectAll();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClear, onSelectAll, visibleIds]);
}
