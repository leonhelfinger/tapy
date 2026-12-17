import * as React from "react";

export interface NavigationState {
  readonly history: readonly string[];
  readonly index: number;
}

export type NavigationAction =
  | { type: "push"; sheetId: string }
  | { type: "back" }
  | { type: "forward" };

export function navigationReducer(
  state: NavigationState,
  action: NavigationAction
): NavigationState {
  switch (action.type) {
    case "push": {
      if (state.history[state.index] === action.sheetId) return state;
      const nextHistory = state.history.slice(0, state.index + 1);
      return {
        history: [...nextHistory, action.sheetId],
        index: nextHistory.length,
      };
    }
    case "back": {
      if (state.index <= 0) return state;
      return { ...state, index: state.index - 1 };
    }
    case "forward": {
      if (state.index >= state.history.length - 1) return state;
      return { ...state, index: state.index + 1 };
    }
  }
}

export function useSheetHistoryNavigation(
  activeSheetId: string | null,
  onSelectSheet: (sheetId: string) => void
) {
  const [navState, dispatch] = React.useReducer(navigationReducer, {
    history: activeSheetId === null ? [] : [activeSheetId],
    index: 0,
  });
  const isNavigatingRef = React.useRef(false);

  React.useEffect(() => {
    if (isNavigatingRef.current) {
      isNavigatingRef.current = false;
      return;
    }
    if (activeSheetId === null) return;
    dispatch({ type: "push", sheetId: activeSheetId });
  }, [activeSheetId]);

  const canGoBack = navState.index > 0;
  const canGoForward = navState.index < navState.history.length - 1;

  const goBack = React.useCallback(() => {
    if (navState.index > 0) {
      isNavigatingRef.current = true;
      const prevId = navState.history[navState.index - 1];
      dispatch({ type: "back" });
      onSelectSheet(prevId);
    }
  }, [navState.index, navState.history, onSelectSheet]);

  const goForward = React.useCallback(() => {
    if (navState.index < navState.history.length - 1) {
      isNavigatingRef.current = true;
      const nextId = navState.history[navState.index + 1];
      dispatch({ type: "forward" });
      onSelectSheet(nextId);
    }
  }, [navState.index, navState.history, onSelectSheet]);

  /* ⌘[ / ⌘] laufen ueber `use-page-shortcuts` (dort sitzen die Tasten-Guards)
     und kommen als Event hier an. */
  React.useEffect(() => {
    const onBack = (): void => goBack();
    const onForward = (): void => goForward();
    window.addEventListener("tapy:history-back", onBack);
    window.addEventListener("tapy:history-forward", onForward);
    return () => {
      window.removeEventListener("tapy:history-back", onBack);
      window.removeEventListener("tapy:history-forward", onForward);
    };
  }, [goBack, goForward]);

  return { canGoBack, canGoForward, goBack, goForward };
}
