"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface LineNumbersGutterProps {
  readonly lineCount: number;
  readonly activeLineIndex: number;
  readonly gutterRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Zeilennummern-Spalte (Gutter).
 * Erbt strikt dieselben Invarianten (--editor-font-family, --editor-font-size, --editor-line-height)
 * wie das Textarea und die Ergebnisspalte, sodass Zeile 1 bis N pixel-exakt auf derselben Baseline liegen.
 */
function LineNumbersGutterComponent({
  lineCount,
  activeLineIndex,
  gutterRef,
}: LineNumbersGutterProps): React.JSX.Element {
  const lineIndices = React.useMemo(
    () => Array.from({ length: lineCount }, (_, index) => index),
    [lineCount]
  );

  return (
    <div
      ref={gutterRef}
      data-matrix-layer="gutter"
      aria-hidden="true"
      className="min-w-12 shrink-0 overflow-hidden border-e border-hairline text-end select-none editor-matrix-text editor-matrix-container-padding editor-matrix-scroll"
    >
      {lineIndices.map((index) => (
        <div
          key={index}
          data-matrix-row={index + 1}
          className={cn(
            "px-2.5 editor-matrix-row editor-matrix-text text-muted-foreground transition-colors",
            index === activeLineIndex && "bg-surface-row-active text-foreground"
          )}
        >
          {index + 1}
        </div>
      ))}
    </div>
  );
}

export const LineNumbersGutter = React.memo(LineNumbersGutterComponent);
