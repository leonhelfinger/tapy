"use client";

import { useCallback, useState } from "react";
import { SettingsTabId } from "@/components/settings/settings-nav-config";
import { accountsEnabled } from "@/lib/features";

/* Der Einstellungsdialog wird aus mehreren Stellen geoeffnet (App-Menue,
   Profil, Desktop-Bruecke); der Zustand gehoert deshalb hierhin, nicht in
   den Renderkoerper der Seite. */
export interface SettingsDialogState {
  readonly isOpen: boolean;
  readonly tab: SettingsTabId;
  readonly open: (tab?: SettingsTabId) => void;
  readonly openProfile: () => void;
  readonly close: () => void;
}

export function useSettingsDialog(): SettingsDialogState {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [tab, setTab] = useState<SettingsTabId>("general");

  const open = useCallback((nextTab: SettingsTabId = "general"): void => {
    /* Ein Klick-Event darf nie als Tab-Nummer landen (app-menu-Test). */
    setTab(typeof nextTab === "string" ? nextTab : "general");
    setIsOpen(true);
  }, []);

  const openProfile = useCallback((): void => {
    open(accountsEnabled ? "profile" : "general");
  }, [open]);

  const close = useCallback((): void => setIsOpen(false), []);

  return { isOpen, tab, open, openProfile, close };
}
