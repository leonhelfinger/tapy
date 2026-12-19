import * as React from "react";
import { UseSheetsResult } from "@/hooks/use-sheets";
import { TapySettings } from "@/lib/settings-store";
import { accountsEnabled } from "@/lib/features";
import { getTranslations } from "@/lib/i18n";
import { getWorkspaceLoadIssue } from "@/hooks/sheets/sheets-store";

export interface PageShortcutActions {
  readonly sheetsState: UseSheetsResult;
  readonly isAnyModalOpen: boolean;
  readonly isCommandSearchOpen?: boolean;
  readonly settings: TapySettings;
  readonly onToggleCommandSearch: () => void;
  /* ⌘N oeffnet das Anlege-Formular (seit §6j), es legt nicht mehr direkt an. */
  readonly onCreateSheet: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenShareModal?: () => void;
  readonly onToggleRightResults?: () => void;
  readonly showToast: (message: string) => void;
}

export function usePageShortcuts(actions: PageShortcutActions): void {
  const actionsRef = React.useRef(actions);

  React.useEffect(() => {
    actionsRef.current = actions;
  });

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const {
        sheetsState,
        isAnyModalOpen,
        isCommandSearchOpen = false,
        settings,
        onToggleCommandSearch,
        onOpenSettings,
        onCreateSheet,
        onOpenShareModal,
        onToggleRightResults,
        showToast,
      } = actionsRef.current;

      if (getWorkspaceLoadIssue() !== null) return;

      const isModifier = e.metaKey || e.ctrlKey;
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (isModifier && e.key.toLowerCase() === "k") {
        // Die Suche darf sich per ⌘K wieder schließen; jedes andere Modal
        // blockiert auch dieses Kürzel.
        if (isAnyModalOpen && !isCommandSearchOpen) return;
        e.preventDefault();
        onToggleCommandSearch();
        return;
      }

      if (isAnyModalOpen) return;

      if (isModifier && e.key === ",") {
        e.preventDefault();
        onOpenSettings();
        return;
      }

      if (isModifier && e.key.toLowerCase() === "n") {
        /* Seit §6j legt ⌘N nichts mehr direkt an: es oeffnet dasselbe
           Formular wie die beiden „+". */
        e.preventDefault();
        onCreateSheet();
        return;
      }

      /* „Go to sheet" wie im leeren Tab: ⌘O oeffnet die Sheet-Suche. */
      if (isModifier && e.key.toLowerCase() === "o") {
        e.preventDefault();
        onToggleCommandSearch();
        return;
      }

      if (
        isModifier &&
        (e.key === "/" || e.key === "Divide" || e.code === "Slash")
      ) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("tapy:toggle-left-sidebar"));
        return;
      }

      if (isModifier && e.key.toLowerCase() === "b") {
        e.preventDefault();
        if (onToggleRightResults) {
          onToggleRightResults();
        } else {
          window.dispatchEvent(new CustomEvent("tapy:toggle-right-results"));
        }
        return;
      }

      /* Zurueck/Vorwaerts im Sheet-Verlauf: der Verlauf lebt im Arbeits-
         bereich, dort haengt ein Listener auf diesen beiden Events. */
      if (isModifier && (e.key === "[" || e.key === "]")) {
        e.preventDefault();
        const eventName =
          e.key === "[" ? "tapy:history-back" : "tapy:history-forward";
        window.dispatchEvent(new CustomEvent(eventName));
        return;
      }

      if (isModifier && e.key.toLowerCase() === "s" && !isInput) {
        e.preventDefault();
        if (accountsEnabled && onOpenShareModal) onOpenShareModal();
        return;
      }

      if (
        accountsEnabled &&
        isModifier &&
        e.key.toLowerCase() === "l" &&
        !isInput
      ) {
        e.preventDefault();
        if (sheetsState.activeSheet === null) return;
        const url = `https://app.gettapy.com/app/?sheet=${sheetsState.activeSheet.id}`;
        void navigator.clipboard.writeText(url).then(() => {
          showToast(getTranslations(settings.language).commandSearchLinkCopied);
        });
      } else if (isModifier && e.key.toLowerCase() === "d" && !isInput) {
        e.preventDefault();
        if (sheetsState.activeSheet !== null) {
          sheetsState.duplicateSheet(sheetsState.activeSheet.id);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
}
