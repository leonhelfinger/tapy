"use client";

import * as React from "react";

export interface WorkspaceResizeState {
  readonly leftWidth: number;
  readonly rightWidth: number;
  readonly isLeftOpen: boolean;
  readonly isRightOpen: boolean;
  readonly isDragging: boolean;
  readonly setLeftWidth: (width: number) => void;
  readonly setRightWidth: (width: number) => void;
  readonly toggleLeftSidebar: () => void;
  readonly toggleRightSidebar: () => void;
  readonly handleLeftResizeStart: (e: React.MouseEvent) => void;
  readonly handleRightResizeStart: (e: React.MouseEvent) => void;
}

export function useWorkspaceResizer(): WorkspaceResizeState {
  const [leftWidth, setLeftWidth] = React.useState<number>(192);
  const [rightWidth, setRightWidth] = React.useState<number>(250);
  const [isLeftOpen, setIsLeftOpen] = React.useState<boolean>(true);
  const [isRightOpen, setIsRightOpen] = React.useState<boolean>(true);
  const [isDragging, setIsDragging] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const rafId = requestAnimationFrame(() => {
      const savedLeftOpen = localStorage.getItem("tapy_left_sidebar_open");
      if (savedLeftOpen !== null) setIsLeftOpen(savedLeftOpen === "true");

      const savedRightOpen = localStorage.getItem("tapy_right_sidebar_open");
      if (savedRightOpen !== null) setIsRightOpen(savedRightOpen === "true");

      const savedLeftWidth = localStorage.getItem("tapy_left_sidebar_width");
      if (savedLeftWidth) {
        const val = parseInt(savedLeftWidth, 10);
        if (!isNaN(val) && val >= 180 && val <= 480) setLeftWidth(val);
      }

      const savedRightWidth = localStorage.getItem("tapy_right_sidebar_width");
      if (savedRightWidth) {
        const val = parseInt(savedRightWidth, 10);
        if (!isNaN(val) && val >= 180 && val <= 480) setRightWidth(val);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toggleLeftSidebar = React.useCallback(() => {
    setIsLeftOpen((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("tapy_left_sidebar_open", String(next));
      }
      return next;
    });
  }, []);

  const toggleRightSidebar = React.useCallback(() => {
    setIsRightOpen((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("tapy_right_sidebar_open", String(next));
      }
      return next;
    });
  }, []);

  const updateLeftWidth = React.useCallback((width: number) => {
    const clamped = Math.max(180, Math.min(480, width));
    setLeftWidth(clamped);
    if (typeof window !== "undefined") {
      localStorage.setItem("tapy_left_sidebar_width", String(clamped));
    }
  }, []);

  const updateRightWidth = React.useCallback((width: number) => {
    const clamped = Math.max(180, Math.min(480, width));
    setRightWidth(clamped);
    if (typeof window !== "undefined") {
      localStorage.setItem("tapy_right_sidebar_width", String(clamped));
    }
  }, []);

  const activeCleanupRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    return () => {
      if (activeCleanupRef.current) {
        activeCleanupRef.current();
        activeCleanupRef.current = null;
      }
    };
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onToggleCustom = () => toggleLeftSidebar();
    // Die Ergebnisspalte hatte keinen Zuhoerer: ⌘B und der Menueintrag im
    // Desktop-Menue liefen ins Leere, seit die Tab-Leiste sie nicht mehr
    // direkt aufruft.
    const onToggleResults = () => toggleRightSidebar();
    window.addEventListener("tapy:toggle-left-sidebar", onToggleCustom);
    window.addEventListener("tapy:toggle-right-results", onToggleResults);
    return () => {
      window.removeEventListener("tapy:toggle-left-sidebar", onToggleCustom);
      window.removeEventListener("tapy:toggle-right-results", onToggleResults);
    };
  }, [toggleLeftSidebar, toggleRightSidebar]);

  const handleLeftResizeStart = React.useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDragging(true);
      const startX = e.clientX;
      const startWidth = leftWidth;
      let finalWidth = startWidth;

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        finalWidth = Math.max(180, Math.min(480, startWidth + delta));
        setLeftWidth(finalWidth);
      };

      const onMouseUp = () => {
        setIsDragging(false);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        activeCleanupRef.current = null;
        try {
          localStorage.setItem("tapy_left_sidebar_width", String(finalWidth));
        } catch {
          // ignore storage error
        }
      };

      activeCleanupRef.current = () => {
        setIsDragging(false);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp, { once: true });
    },
    [leftWidth]
  );

  const handleRightResizeStart = React.useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDragging(true);
      const startX = e.clientX;
      const startWidth = rightWidth;
      let finalWidth = startWidth;

      const onMouseMove = (moveEvent: MouseEvent) => {
        const delta = startX - moveEvent.clientX;
        finalWidth = Math.max(180, Math.min(480, startWidth + delta));
        setRightWidth(finalWidth);
      };

      const onMouseUp = () => {
        setIsDragging(false);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
        activeCleanupRef.current = null;
        try {
          localStorage.setItem("tapy_right_sidebar_width", String(finalWidth));
        } catch {
          // ignore storage error
        }
      };

      activeCleanupRef.current = () => {
        setIsDragging(false);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp, { once: true });
    },
    [rightWidth]
  );

  return {
    leftWidth,
    rightWidth,
    isLeftOpen,
    isRightOpen,
    isDragging,
    setLeftWidth: updateLeftWidth,
    setRightWidth: updateRightWidth,
    toggleLeftSidebar,
    toggleRightSidebar,
    handleLeftResizeStart,
    handleRightResizeStart,
  };
}
