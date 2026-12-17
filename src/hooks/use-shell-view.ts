"use client";

import * as React from "react";

/* Die Ansichten, die wie ein Tab in der Leiste stehen, aber kein Sheet sind.
   „Meine Sheets" oeffnet die Liste, der leere Tab aus dem frueheren „+ "-Menue
   ist entfallen: beide „+" oeffnen jetzt das Erstellen-Fenster direkt. */
export type ShellViewId = "my-sheets";

/* Der Listenfilter gehoert zum Tab, nicht zur Flaeche: die Flaeche haengt aus,
   sobald ein Sheet aktiv wird, und §6j verlangt, dass der Filter lebt, solange
   der Tab lebt. Schliessen setzt ihn auf „Alle“ zurueck. */
export type MySheetsFilter = "all" | "recent" | "favorites";

export interface ShellViewState {
  readonly view: ShellViewId | null;
  readonly isMySheetsActive: boolean;
  readonly isComposerOpen: boolean;
  readonly selected: ReadonlySet<string>;
  readonly setSelected: (next: ReadonlySet<string>) => void;
  readonly filter: MySheetsFilter;
  readonly setFilter: (next: MySheetsFilter) => void;
  readonly openMySheets: () => void;
  readonly closeView: () => void;
  readonly deactivateView: () => void;
  readonly openComposer: () => void;
  readonly closeComposer: () => void;
}

export function useShellView(): ShellViewState {
  const [view, setView] = React.useState<ShellViewId | null>(null);
  /* Offen und aktiv sind zwei Dinge: der Tab bleibt in der Leiste, wenn ein
     Sheet aktiv wird — nur die Auswahl wandert. */
  const [isActive, setIsActive] = React.useState<boolean>(false);
  const [isComposerOpen, setIsComposerOpen] = React.useState<boolean>(false);
  /* Die Auswahl liegt hier und nicht in der Ansicht, weil ein Klick auf eine
     Zeile das Sheet oeffnet: die Ansicht verschwindet, die Auswahl bleibt. */
  const [selected, setSelectedState] = React.useState<ReadonlySet<string>>(
    () => new Set()
  );
  const setSelected = React.useCallback(
    (next: ReadonlySet<string>) => setSelectedState(next),
    []
  );
  const [filter, setFilterState] = React.useState<MySheetsFilter>("all");
  const setFilter = React.useCallback(
    (next: MySheetsFilter) => setFilterState(next),
    []
  );

  const openMySheets = React.useCallback(() => {
    setView("my-sheets");
    setIsActive(true);
  }, []);
  const closeView = React.useCallback(() => {
    setView(null);
    setIsActive(false);
    /* Ein geschlossener Tab vergisst seinen Filter: neu geoeffnet ist es
       wieder „Alle“ — der Filter lebt nur, solange der Tab lebt. */
    setFilterState("all");
  }, []);
  const deactivateView = React.useCallback(() => setIsActive(false), []);
  const openComposer = React.useCallback(() => {
    setIsComposerOpen(true);
    /* Das Fenster legt das Sheet an und schliesst sich; die Liste soll es
       danach sofort zeigen. */
    setView((current) => current ?? "my-sheets");
    setIsActive(true);
  }, []);
  const closeComposer = React.useCallback(() => setIsComposerOpen(false), []);

  return React.useMemo(
    () => ({
      view,
      isMySheetsActive: view === "my-sheets" && isActive,
      isComposerOpen,
      selected,
      setSelected,
      filter,
      setFilter,
      openMySheets,
      closeView,
      deactivateView,
      openComposer,
      closeComposer,
    }),
    [
      view,
      isActive,
      isComposerOpen,
      selected,
      setSelected,
      filter,
      setFilter,
      openMySheets,
      closeView,
      deactivateView,
      openComposer,
      closeComposer,
    ]
  );
}
