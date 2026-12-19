"use client";

import * as React from "react";
import { CommandSearchModal } from "@/components/command-search-modal";
import { showToast } from "@/components/ui/toast";
import { accountsEnabled } from "@/lib/features";
import { SheetDocument } from "@/types/sheets";
import { useTranslations } from "@/lib/settings-store";

/**
 * Kapselt das Command-Search-Overlay inklusive Sheet-Link-Kopieren, damit die
 * Seitenkomponente unter dem 250-Zeilen-Limit bleibt.
 */
export function CommandSearchHost(props: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onOpenTab: (sheetId: string) => void;
  readonly onCreateSheet: () => void;
}): React.JSX.Element {
  const translations = useTranslations();
  return (
    <CommandSearchModal
      open={props.open}
      onOpenChange={props.onOpenChange}
      sheets={props.sheets}
      onSelectSheet={(sheetId) => {
        props.onSelectSheet(sheetId);
        props.onOpenChange(false);
      }}
      onOpenInNewTab={(sheetId) => {
        props.onOpenTab(sheetId);
        props.onOpenChange(false);
      }}
      onCreateNewSheet={() => {
        props.onCreateSheet();
        props.onOpenChange(false);
      }}
      onCopyLink={(sheetId) => {
        if (!accountsEnabled) return;
        const url = `https://app.gettapy.com/app/?sheet=${sheetId}`;
        void navigator.clipboard.writeText(url).then(() => {
          showToast(translations.commandSearchLinkCopied);
        });
      }}
    />
  );
}
