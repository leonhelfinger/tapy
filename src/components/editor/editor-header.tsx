"use client";

import * as React from "react";
import { HeaderRightActions } from "@/components/header";
import { TitleRecentPopover } from "@/components/title-recent-popover";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppLocale, TranslationDictionary } from "@/lib/i18n";
import { SheetDocument, SheetFolder } from "@/types/sheets";

export function WorkspaceTopBar(props: {
  readonly currentSheet: SheetDocument | null;
  readonly recentSheets: ReadonlyArray<SheetDocument>;
  readonly openTabs: ReadonlyArray<SheetDocument>;
  readonly totalSheetsCount: number;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly locale: AppLocale;
  readonly translations: TranslationDictionary;
  readonly onSelectSheet: (id: string) => void;
  readonly onCloseTab: (id: string) => void;
  readonly onOpenNewTab: () => void;
  readonly onRenameTitle: () => void;
  readonly onOpenFullSearch: () => void;
  readonly onOpenShare: () => void;
  readonly onOpenHistory: () => void;
  readonly onToggleFavorite: () => void;
  readonly onToggleLock: () => void;
  readonly onToggleOffline: () => void;
  readonly onDuplicateSheet: () => void;
  readonly onMoveSheetToFolder: (folderId: string) => void;
  readonly onDeleteSheet: () => void;
}): React.JSX.Element {
  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-0 bg-transparent text-foreground px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        <SidebarTrigger />
        <div className="h-4">
          <Separator orientation="vertical" />
        </div>
        {props.currentSheet !== null && (
          <TitleRecentPopover
            currentSheet={props.currentSheet}
            recentSheets={props.recentSheets}
            totalSheetsCount={props.totalSheetsCount}
            locale={props.locale}
            onSelectSheet={props.onSelectSheet}
            onOpenFullSearch={props.onOpenFullSearch}
            onRenameTitle={props.onRenameTitle}
          />
        )}
      </div>
      {props.currentSheet !== null && (
        <HeaderRightActions
          sheet={props.currentSheet}
          folders={props.folders}
          translations={props.translations}
          onOpenShare={props.onOpenShare}
          onOpenHistory={props.onOpenHistory}
          onToggleFavorite={props.onToggleFavorite}
          onToggleLock={props.onToggleLock}
          onToggleOffline={props.onToggleOffline}
          onDuplicate={props.onDuplicateSheet}
          onMoveToFolder={props.onMoveSheetToFolder}
          onDeleteSheet={props.onDeleteSheet}
        />
      )}
    </header>
  );
}
