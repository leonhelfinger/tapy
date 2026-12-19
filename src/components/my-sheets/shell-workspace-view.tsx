"use client";

import * as React from "react";
import { FileTextIcon } from "lucide-react";
import { MySheetsView } from "@/components/my-sheets/my-sheets-view";
import { ShellViewState } from "@/hooks/use-shell-view";
import { AppLocale, TranslationDictionary } from "@/lib/i18n";
import { SheetDocument, SheetFolder, SheetTag } from "@/types/sheets";

export interface ShellWorkspaceArgs {
  readonly shell: ShellViewState;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly tags: ReadonlyArray<SheetTag>;
  readonly locale: AppLocale;
  readonly translations: TranslationDictionary;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onRequestRename: (sheet: SheetDocument) => void;
  readonly onDeleteSheet: (sheetId: string) => void;
  readonly onMoveSheetToFolder: (sheetId: string, folderId: string) => void;
  readonly onDuplicateSheet: (sheetId: string) => void;
  readonly onToggleFavorite: (sheetId: string) => void;
  readonly onToggleLock: (sheetId: string) => void;
  readonly onToggleOffline: (sheetId: string) => void;
  readonly onOpenHistory: (sheetId: string) => void;
  readonly onSetSheetTags: (
    sheetIds: ReadonlyArray<string>,
    tagId: string,
    enabled: boolean
  ) => void;
  readonly onCreateTag: (tag: SheetTag) => string;
}

export interface ShellWorkspaceView {
  readonly viewTab:
    | {
        readonly label: string;
        readonly icon: React.ReactNode;
        readonly isActive: boolean;
        readonly onSelect: () => void;
        readonly onClose: () => void;
      }
    | undefined;
  readonly isMySheetsOpen: boolean;
  readonly mySheets: React.ReactNode;
}

/* Alles, was „Meine Sheets" an der Arbeitsflaeche braucht: der Tab in der
   Leiste und die Flaeche statt des Editors. Es steht hier, weil `main-editor`
   an der 250-Zeilen-Grenze steht und das Zeilen-Menue sonst doppelt verdrahtet
   waere. */
export function createShellWorkspaceView(
  args: ShellWorkspaceArgs
): ShellWorkspaceView {
  const { shell, translations } = args;
  const isMySheetsOpen = shell.isMySheetsActive;

  return {
    /* Ohne offene Ansicht gibt es keinen Tab: er entsteht erst mit dem
       Klick auf die Zeile in der Seitenleiste. */
    viewTab:
      shell.view === "my-sheets"
        ? {
            label: translations.mySheets,
            icon: <FileTextIcon className="size-4" />,
            isActive: shell.isMySheetsActive,
            onSelect: shell.openMySheets,
            onClose: shell.closeView,
          }
        : undefined,
    isMySheetsOpen,
    mySheets: (
      <MySheetsView
        sheets={args.sheets}
        folders={args.folders}
        tags={args.tags}
        locale={args.locale}
        translations={translations}
        sheetActions={{
          onDuplicateSheet: args.onDuplicateSheet,
          onToggleFavorite: args.onToggleFavorite,
          onToggleLock: args.onToggleLock,
          onToggleOffline: args.onToggleOffline,
          onOpenHistory: args.onOpenHistory,
        }}
        selected={shell.selected}
        onSelectionChange={shell.setSelected}
        filter={shell.filter}
        onFilterChange={shell.setFilter}
        onSelectSheet={args.onSelectSheet}
        onRequestRename={(sheet) => args.onRequestRename(sheet)}
        onDeleteSheet={args.onDeleteSheet}
        onMoveSheetToFolder={args.onMoveSheetToFolder}
        onSetSheetTags={args.onSetSheetTags}
        onCreateTag={args.onCreateTag}
        onCreateSheet={shell.openComposer}
      />
    ),
  };
}
