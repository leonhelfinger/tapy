import * as React from "react";
import type { SheetTag } from "@/types/sheets";

export interface SheetTagChipProps {
  readonly tag: SheetTag;
}

/* Die Anatomie aus §6k: 22 hoch, Punkt 8, Label 12/16, hoechstens 120
   breit mit Ellipse. Die Farbe kommt als Daten-Attribut aus der Palette,
   nie als Hex in der Komponente. */
export function SheetTagChip(props: SheetTagChipProps): React.JSX.Element {
  return (
    <span
      className="tag-chip flex h-(--height-chip) max-w-30 shrink-0 items-center gap-1.5 rounded-full px-2 text-chip text-foreground"
      data-tag-color={props.tag.color}
    >
      <span className="tag-dot size-2 shrink-0 rounded-full" />
      <span className="truncate">{props.tag.name}</span>
    </span>
  );
}

export interface SheetTagOverflowChipProps {
  readonly count: number;
}

/* Mehr als drei Tags: die ersten drei, dann „+n" in der ruhigen Flaeche. */
export function SheetTagOverflowChip(
  props: SheetTagOverflowChipProps
): React.JSX.Element {
  return (
    <span className="flex h-(--height-chip) shrink-0 items-center rounded-full bg-chip-surface px-2 text-chip text-muted-foreground">
      +{props.count}
    </span>
  );
}
