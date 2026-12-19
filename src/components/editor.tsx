"use client";

import * as React from "react";
import { LineNumbersGutter } from "@/components/editor/line-numbers";
import {
  getSegmentColorClass,
  segmentLineForHighlighting,
  SYNTAX_COLOR_SWATCH_CLASS,
  SYNTAX_COLOR_TEXT_CLASS,
} from "@/components/editor/syntax-highlight";
import type {
  HighlightCategory,
  HighlightSegment,
} from "@/components/editor/syntax-highlight";
import { SyntaxColorsSettings, TapySettings } from "@/lib/settings-store";
import { cn } from "@/lib/utils";

export {
  SYNTAX_COLOR_SWATCH_CLASS,
  SYNTAX_COLOR_TEXT_CLASS,
  segmentLineForHighlighting,
};
export type { HighlightCategory, HighlightSegment };

interface HighlightedBackdropLineProps {
  readonly lineNumber: number;
  readonly lineText: string;
  readonly isActive: boolean;
  readonly syntaxColors: SyntaxColorsSettings;
  readonly numberFormatLocale: TapySettings["numberFormatLocale"];
}

function areHighlightedLinesEqual(
  prev: HighlightedBackdropLineProps,
  next: HighlightedBackdropLineProps
): boolean {
  return (
    prev.lineNumber === next.lineNumber &&
    prev.lineText === next.lineText &&
    prev.isActive === next.isActive &&
    prev.syntaxColors === next.syntaxColors &&
    prev.numberFormatLocale === next.numberFormatLocale
  );
}

const HighlightedBackdropLine = React.memo(
  function HighlightedBackdropLineComponent({
    lineNumber,
    lineText,
    isActive,
    syntaxColors,
    numberFormatLocale,
  }: HighlightedBackdropLineProps): React.JSX.Element {
    const segments = React.useMemo(
      () => segmentLineForHighlighting(lineText, numberFormatLocale),
      [lineText, numberFormatLocale]
    );
    return (
      <div
        data-matrix-row={lineNumber}
        className={cn(
          "min-w-full w-max whitespace-pre editor-matrix-row editor-matrix-text editor-matrix-horizontal-padding",
          isActive && "bg-surface-row-active"
        )}
      >
        {segments.length === 0 ? (
          <span>{"\u200B"}</span>
        ) : (
          segments.map((segment, index) => (
            <span
              key={index}
              className={getSegmentColorClass(segment, syntaxColors)}
            >
              {segment.text}
            </span>
          ))
        )}
      </div>
    );
  },
  areHighlightedLinesEqual
);

export interface NotepadEditorProps {
  readonly content: string;
  readonly lineCount: number;
  readonly activeLineIndex: number;
  readonly settings: TapySettings;
  readonly placeholder: string;
  readonly ariaLabel: string;
  readonly readOnly?: boolean;
  readonly textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  readonly gutterRef: React.RefObject<HTMLDivElement | null>;
  readonly backdropRef: React.RefObject<HTMLDivElement | null>;
  readonly onScroll: () => void;
  readonly onChangeContent: (nextText: string, cursorPos: number) => void;
  readonly onUpdateCursor: (cursorPos: number) => void;
  readonly onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}

export function NotepadEditor({
  content,
  activeLineIndex,
  settings,
  placeholder,
  ariaLabel,
  readOnly,
  textareaRef,
  gutterRef,
  backdropRef,
  onScroll,
  onChangeContent,
  onUpdateCursor,
  onKeyDown,
}: NotepadEditorProps): React.JSX.Element {
  const lines = React.useMemo(() => content.split("\n"), [content]);

  return (
    <div className="relative flex min-w-0 flex-1 overflow-hidden bg-card">
      {settings.showLineNumbers && (
        <LineNumbersGutter
          lineCount={lines.length}
          activeLineIndex={activeLineIndex}
          gutterRef={gutterRef}
        />
      )}
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div
          ref={backdropRef}
          data-matrix-layer="backdrop"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden editor-matrix-container-padding editor-matrix-scroll"
        >
          {lines.map((lineText, index) => (
            <HighlightedBackdropLine
              key={index}
              lineNumber={index + 1}
              lineText={lineText}
              isActive={index === activeLineIndex}
              syntaxColors={settings.syntaxColors}
              numberFormatLocale={settings.numberFormatLocale}
            />
          ))}
        </div>
        <textarea
          ref={textareaRef}
          data-matrix-layer="textarea"
          value={content}
          readOnly={readOnly}
          spellCheck={false}
          placeholder={placeholder}
          aria-label={ariaLabel}
          onScroll={onScroll}
          onKeyDown={onKeyDown}
          onChange={(event) =>
            onChangeContent(event.target.value, event.target.selectionStart)
          }
          onSelect={(event) =>
            onUpdateCursor(event.currentTarget.selectionStart)
          }
          className={cn(
            "relative z-10 h-full w-full resize-none overflow-auto bg-transparent whitespace-pre text-transparent caret-foreground selection:bg-primary/20 selection:text-transparent placeholder:text-muted-foreground border-0 m-0 editor-matrix-text editor-matrix-container-padding editor-matrix-horizontal-padding editor-matrix-scroll",
            readOnly && "cursor-default caret-transparent select-text"
          )}
        />
      </div>
    </div>
  );
}
