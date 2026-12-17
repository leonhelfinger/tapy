"use client";

import * as React from "react";
import { useSynchronizedEditorScroll } from "@/hooks/use-editor-scroll";
import {
  applySmartTypingTransforms,
} from "@/lib/editor-settings-helpers";
import { TapySettings } from "@/lib/settings-store";

export interface WorkspaceInteractionState {
  readonly activeLineIndex: number;
  readonly copiedLineIndex: number | null;
  readonly textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  readonly gutterRef: React.RefObject<HTMLDivElement | null>;
  readonly backdropRef: React.RefObject<HTMLDivElement | null>;
  readonly resultsRef: React.RefObject<HTMLDivElement | null>;
  readonly syncFromEditor: () => void;
  readonly syncFromResults: () => void;
  readonly handleTextChange: (rawText: string, cursorPos: number) => void;
  readonly handleCursorUpdate: (cursorPos: number) => void;
  readonly handleKeyDown: (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => void;
  readonly handleAnswerAction: (
    lineIndex: number,
    formattedResult: string
  ) => void;
}

export function computeActiveLineIndex(text: string, cursorIndex: number): number {
  return text.slice(0, cursorIndex).split("\n").length - 1;
}

export function useWorkspaceInteractions(
  content: string,
  settings: TapySettings,
  onContentChange: (nextText: string) => void
): WorkspaceInteractionState {
  const [activeLineIndex, setActiveLineIndex] = React.useState<number>(0);
  const [copiedLineIndex, setCopiedLineIndex] = React.useState<number | null>(
    null
  );

  const {
    textareaRef,
    gutterRef,
    backdropRef,
    resultsRef,
    syncFromEditor,
    syncFromResults,
  } = useSynchronizedEditorScroll();

  const handleCursorUpdate = React.useCallback(
    (cursorPos: number) => {
      setActiveLineIndex(computeActiveLineIndex(content, cursorPos));
    },
    [content]
  );

  const handleTextChange = React.useCallback(
    (rawText: string, cursorPos: number) => {
      const transformedText = applySmartTypingTransforms(
        rawText,
        content,
        settings
      );
      onContentChange(transformedText);
      setActiveLineIndex(computeActiveLineIndex(transformedText, cursorPos));
    },
    [content, settings, onContentChange]
  );

  const copiedTimeoutRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current !== null) {
        window.clearTimeout(copiedTimeoutRef.current);
      }
    };
  }, []);

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Tab") {
        event.preventDefault();
        const textarea = textareaRef.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const next = `${content.substring(0, start)}  ${content.substring(end)}`;
        onContentChange(next);
        requestAnimationFrame(() => {
          textarea.selectionStart = textarea.selectionEnd = start + 2;
          setActiveLineIndex(computeActiveLineIndex(next, start + 2));
        });
      }
    },
    [content, onContentChange, textareaRef]
  );

  const handleAnswerAction = React.useCallback(
    (lineIndex: number, formattedResult: string) => {
      const cleaned = formattedResult.replace(/,/g, "").trim();
      navigator.clipboard.writeText(cleaned).catch(() => {});
      setCopiedLineIndex(lineIndex);
      if (copiedTimeoutRef.current !== null) {
        window.clearTimeout(copiedTimeoutRef.current);
      }
      copiedTimeoutRef.current = window.setTimeout(() => {
        setCopiedLineIndex((prev) => (prev === lineIndex ? null : prev));
      }, 1500);
    },
    []
  );

  return {
    activeLineIndex,
    copiedLineIndex,
    textareaRef,
    gutterRef,
    backdropRef,
    resultsRef,
    syncFromEditor,
    syncFromResults,
    handleTextChange,
    handleCursorUpdate,
    handleKeyDown,
    handleAnswerAction,
  };
}
