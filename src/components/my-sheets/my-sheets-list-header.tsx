"use client";

import * as React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectionState } from "@/components/my-sheets/selection";

export interface MySheetsListHeaderProps {
  readonly state: SelectionState;
  readonly label: string;
  readonly onToggle: () => void;
}

/* Kopf der Liste: nur die Checkbox, an derselben x-Position wie die
   Zeilen-Checkbox und 44 hoch wie eine Zeile (§6j). Sie ist immer sichtbar —
   die eine Ausnahme zur Hover-Regel, weil „alle auswaehlen" ohne Suchen
   auffindbar sein muss. */
export function MySheetsListHeader(
  props: MySheetsListHeaderProps
): React.JSX.Element {
  return (
    <div className="-ml-px flex h-11 shrink-0 items-center pl-4 pr-4">
      <Checkbox
        checked={props.state === "all"}
        indeterminate={props.state === "some"}
        onCheckedChange={() => undefined}
        onClick={props.onToggle}
        aria-label={props.label}
        className="size-3.5"
      />
    </div>
  );
}
