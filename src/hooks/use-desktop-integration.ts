import * as React from "react";
import {
  isDesktop,
  isMacOS,
  listenDesktopEvent,
} from "@/lib/desktop/desktop-bridge";
import { useDesktopUpdates } from "@/hooks/use-desktop-updates";

export interface DesktopIntegrationHandlers {
  readonly onCreateSheet: () => void;
  readonly onOpenSettings: () => void;
  readonly onToggleSidebar: () => void;
  readonly onToggleResults?: () => void;
  readonly onFocusEditor?: () => void;
}

export interface DesktopIntegrationState {
  readonly isDesktopApp: boolean;
  readonly isMac: boolean;
  readonly isFullscreen: boolean;
}

export function useDesktopIntegration(
  handlers: DesktopIntegrationHandlers
): DesktopIntegrationState {
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const handlersRef = React.useRef(handlers);

  useDesktopUpdates();

  React.useEffect(() => {
    handlersRef.current = handlers;
  });

  React.useEffect(() => {
    if (!isDesktop()) return;

    const unlistens = [
      listenDesktopEvent("menu-new-sheet", () => {
        handlersRef.current.onCreateSheet();
      }),
      listenDesktopEvent("menu-open-settings", () => {
        handlersRef.current.onOpenSettings();
      }),
      listenDesktopEvent("menu-toggle-sidebar", () => {
        handlersRef.current.onToggleSidebar();
      }),
      listenDesktopEvent("menu-toggle-results", () => {
        handlersRef.current.onToggleResults?.();
      }),
      listenDesktopEvent("desktop-spotlight-activated", () => {
        handlersRef.current.onFocusEditor?.();
      }),
    ];

    const checkFullscreen = (): void => {
      if (typeof window !== "undefined") {
        setIsFullscreen(Boolean(document.fullscreenElement));
      }
    };

    window.addEventListener("resize", checkFullscreen);
    document.addEventListener("fullscreenchange", checkFullscreen);

    return () => {
      unlistens.forEach((unlisten) => unlisten());
      window.removeEventListener("resize", checkFullscreen);
      document.removeEventListener("fullscreenchange", checkFullscreen);
    };
  }, []);

  return {
    isDesktopApp: isDesktop(),
    isMac: isMacOS(),
    isFullscreen,
  };
}
