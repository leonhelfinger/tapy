"use client";

import { useCallback, useEffect, useRef } from "react";

export interface EditorScrollRefs {
  readonly textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  readonly gutterRef: React.RefObject<HTMLDivElement | null>;
  readonly backdropRef: React.RefObject<HTMLDivElement | null>;
  readonly resultsRef: React.RefObject<HTMLDivElement | null>;
  readonly syncFromEditor: () => void;
  readonly syncFromResults: () => void;
}

function applyScrollTopToElements(
  scrollTop: number,
  targets: ReadonlyArray<HTMLElement | null>
): void {
  const clampedScrollTop = Math.max(0, scrollTop);
  for (const element of targets) {
    if (element && Math.abs(element.scrollTop - clampedScrollTop) >= 0.5) {
      element.scrollTop = clampedScrollTop;
    }
  }
}

function scheduleSyncRelease(
  isSyncingRef: React.RefObject<boolean>,
  rafIdRef: React.RefObject<number | null>
): void {
  if (typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
    isSyncingRef.current = false;
    return;
  }
  if (rafIdRef.current !== null) {
    window.cancelAnimationFrame(rafIdRef.current);
  }
  rafIdRef.current = window.requestAnimationFrame(() => {
    rafIdRef.current = null;
    isSyncingRef.current = false;
  });
}

/**
 * Koppelt die vertikale (scrollTop) und horizontale (scrollLeft) Scroll-Position
 * strikt 1:1 über alle 4 Editor-Schichten mit rAF-Echo-Sperre.
 */
export function useSynchronizedEditorScroll(): EditorScrollRefs {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const isSyncingRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    const raf = rafIdRef;
    return () => {
      const activeId = raf.current;
      if (activeId !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(activeId);
      }
    };
  }, []);

  const syncFromEditor = useCallback((): void => {
    if (isSyncingRef.current || !textareaRef.current) return;
    isSyncingRef.current = true;
    applyScrollTopToElements(textareaRef.current.scrollTop, [
      gutterRef.current,
      backdropRef.current,
      resultsRef.current,
    ]);
    const nextScrollLeft = Math.max(0, textareaRef.current.scrollLeft);
    if (
      backdropRef.current &&
      Math.abs(backdropRef.current.scrollLeft - nextScrollLeft) >= 0.5
    ) {
      backdropRef.current.scrollLeft = nextScrollLeft;
    }
    scheduleSyncRelease(isSyncingRef, rafIdRef);
  }, []);

  const syncFromResults = useCallback((): void => {
    if (isSyncingRef.current || !resultsRef.current) return;
    isSyncingRef.current = true;
    applyScrollTopToElements(resultsRef.current.scrollTop, [
      textareaRef.current,
      gutterRef.current,
      backdropRef.current,
    ]);
    scheduleSyncRelease(isSyncingRef, rafIdRef);
  }, []);

  return {
    textareaRef,
    gutterRef,
    backdropRef,
    resultsRef,
    syncFromEditor,
    syncFromResults,
  };
}
