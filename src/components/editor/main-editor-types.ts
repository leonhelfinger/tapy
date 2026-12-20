"use client";

import * as React from "react";
import { EvaluatedLine } from "@/engine";
import { ExchangeRatesState } from "@/hooks/use-exchange-rates";
import { ShellViewState } from "@/hooks/use-shell-view";
import {
  SheetDocument,
  SheetFolder,
  SheetHistoryEntry,
  SheetTag,
} from "@/types/sheets";

export interface MainEditorProps {
  readonly sidebar?: React.ReactNode;
  readonly activeSheet: SheetDocument | null;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly tags: ReadonlyArray<SheetTag>;
  readonly openTabSheets: ReadonlyArray<SheetDocument>;
  readonly recentSheets: ReadonlyArray<SheetDocument>;
  readonly exchangeRates: ExchangeRatesState;
  readonly evaluationResult?: {
    readonly evaluatedLines: EvaluatedLine[];
    readonly formattedTotal: string;
  };
  readonly onContentChange: (nextContent: string) => void;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onOpenTab: (sheetId: string) => void;
  readonly onCloseTab: (sheetId: string) => void;
  readonly onCreateSheet: (folderId?: string) => void;
  readonly onDeleteSheet: (sheetId: string) => void;
  readonly onDuplicateSheet: (sheetId: string) => void;
  readonly onMoveSheetToFolder: (sheetId: string, folderId: string) => void;
  readonly onToggleFavorite: (sheetId: string) => void;
  readonly onSetSheetTags: (
    sheetIds: ReadonlyArray<string>,
    tagId: string,
    enabled: boolean
  ) => void;
  readonly onCreateTag: (tag: SheetTag) => string;
  readonly onToggleLock: (sheetId: string) => void;
  readonly onToggleOffline: (sheetId: string) => void;
  readonly onRequestRenameActive: (sheet?: SheetDocument) => void;
  readonly onResetSheets: () => void;
  readonly onOpenShare: () => void;
  readonly onOpenHistory: () => void;
  readonly onOpenCommandSearch: () => void;
  readonly historyEntries: ReadonlyArray<SheetHistoryEntry>;
  readonly onRestoreHistoryEntry: (entry: SheetHistoryEntry) => void;
  /* „Meine Sheets" ist ein Tab ohne Sheet-Bezug: der Zustand entsteht in
     page.tsx, weil auch die Zeile in der Seitenleiste ihn oeffnet. */
  readonly shell: ShellViewState;
  readonly onOpenSettings?: () => void;
  readonly onOpenProfileSettings?: () => void;
  readonly onOpenAuth?: () => void;
  readonly onOpenNotifications?: () => void;
  readonly onOpenHelp?: () => void;
  readonly onOpenAbout?: () => void;
  readonly trashedSheets: ReadonlyArray<SheetDocument>;
  readonly onRestoreSheet: (sheetId: string) => void;
  readonly onPermanentlyDeleteSheet: (sheetId: string) => void;
  readonly onDropFile?: (
    fileName: string,
    content: string,
    folderId?: string
  ) => void;
}
