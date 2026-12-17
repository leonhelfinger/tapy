"use client";

import * as React from "react";

/**
 * Ehrlicher Hinweis im Store-Tab: 1.0 ist lokal, die beworbenen Cloud- und
 * Update-Funktionen sind noch nicht enthalten.
 */
export function StoreScopeNote(props: {
  readonly isEnglish: boolean;
}): React.JSX.Element {
  return (
    <p className="rounded-md border border-border bg-chip-surface px-3 py-2 text-ui text-muted-foreground">
      {props.isEnglish
        ? "Tapy 1.0 is a local notebook calculator: accounts, cloud sync, sharing and live data are not part of this version. Signed background updates arrive in phase 1."
        : "Tapy 1.0 ist ein lokaler Rechner: Konten, Cloud-Sync, Teilen und Live-Daten sind nicht enthalten. Signierte Hintergrund-Updates folgen in Phase 1."}
    </p>
  );
}
