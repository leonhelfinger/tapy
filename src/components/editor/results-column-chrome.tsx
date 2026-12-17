"use client";

import * as React from "react";
import { SigmaIcon } from "lucide-react";
import { TranslationDictionary } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface ResultsColumnHeaderProps {
  readonly translations: TranslationDictionary;
}

/* Kopf der rechten Spalte: 36 hoch, Haarlinie unten, damit alle drei Spalten
   auf derselben Linie stehen. Beschriftung wie in Linears Panel-Kopf in
   normaler Schreibung 13/18 mit Icon links, kein 11-px-Kapitälchen. */
export function ResultsColumnHeader(
  props: ResultsColumnHeaderProps
): React.JSX.Element {
  return (
    <div className="flex h-(--height-bar) shrink-0 items-center gap-1.5 border-b border-hairline px-2 text-muted-foreground select-none">
      <SigmaIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="truncate text-ui font-medium">
        {props.translations.resultsAriaLabel}
      </span>
    </div>
  );
}

export interface ResultsTotalFooterProps {
  readonly formattedTotal: string;
  readonly resultsColorClass: string;
  readonly translations: TranslationDictionary;
}

/* Fusszeile statt schwebender Karte: 36 hoch, Haarlinie oben, Wert rechts in
   Mono. Die Beschriftung steht wie der Kopf in normaler Schreibung 13/18 —
   versale Formular-Labels gibt es im Hauptbereich keine mehr. */
export function ResultsTotalFooter(
  props: ResultsTotalFooterProps
): React.JSX.Element {
  return (
    <div
      role="status"
      aria-label={`${props.translations.totalLabel}: ${props.formattedTotal}`}
      className="flex h-(--height-bar) shrink-0 items-center justify-end gap-2 border-t border-hairline px-3 select-none"
    >
      <span className="text-ui font-medium text-muted-foreground">
        {props.translations.totalLabel}
      </span>
      <span
        className={cn(
          "font-mono text-ui font-medium tabular-nums",
          props.resultsColorClass
        )}
      >
        {props.formattedTotal}
      </span>
    </div>
  );
}
