"use client";

import * as React from "react";
import {
  getNotebookSessionServerSnapshot,
  getNotebookSessionSnapshot,
  initializeNotebookSession,
  subscribeToNotebookSession,
  type NotebookSessionState,
} from "@/lib/notebook/notebook-session";

export function useNotebookSession(): NotebookSessionState {
  const snapshot = React.useSyncExternalStore(
    subscribeToNotebookSession,
    getNotebookSessionSnapshot,
    getNotebookSessionServerSnapshot
  );
  React.useEffect(() => {
    void initializeNotebookSession();
  }, []);
  return snapshot;
}
