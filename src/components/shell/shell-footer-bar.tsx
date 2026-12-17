"use client";

import * as React from "react";
import { AppMenu } from "@/components/shell/app-menu";
import { SheetHistoryPopover } from "@/components/shell/sheet-history-popover";
import { ShortcutsDialog } from "@/components/shell/shortcuts-dialog";
import { StatusDialog } from "@/components/shell/status-dialog";
import {
  PermanentDeleteDialog,
  TrashModal,
} from "@/components/sidebar/trash-modal";
import { Button } from "@/components/ui/button";
import { useSettings, useTranslations } from "@/lib/settings-store";
import { SheetDocument, SheetHistoryEntry } from "@/types/sheets";

export interface ShellFooterBarProps {
  readonly onOpenSettings: () => void;
  readonly onOpenSyntaxHelp: () => void;
  readonly onOpenAbout: () => void;
  readonly onOpenHistory: () => void;
  readonly historyEntries: ReadonlyArray<SheetHistoryEntry>;
  readonly onRestoreHistoryEntry: (entry: SheetHistoryEntry) => void;
  readonly trashedSheets: ReadonlyArray<SheetDocument>;
  readonly onRestoreSheet: (sheetId: string) => void;
  readonly onPermanentlyDeleteSheet: (sheetId: string) => void;
}

/* Die Fussleiste liegt auf dem Canvas, unter der Karte: links der Logo-Knopf
   mit dem Anwendungsmenue, rechts Hilfe. Sie ersetzt die Zeile im
   Seitenleisten-Fuss, damit die Sidebar selbst flach auf dem Canvas bleibt. */
export function ShellFooterBar(props: ShellFooterBarProps): React.JSX.Element {
  const translations = useTranslations();
  const settings = useSettings();
  const [isTrashOpen, setIsTrashOpen] = React.useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] =
    React.useState<boolean>(false);
  const [isStatusOpen, setIsStatusOpen] = React.useState<boolean>(false);
  const [sheetToDelete, setSheetToDelete] =
    React.useState<SheetDocument | null>(null);

  return (
    <div
      data-tauri-drag-region=""
      className="flex h-(--height-bar) w-full shrink-0 items-center justify-between bg-shell-canvas px-2 select-none"
    >
      <AppMenu
        onOpenSettings={props.onOpenSettings}
        onOpenAbout={props.onOpenAbout}
        onOpenTrash={() => setIsTrashOpen(true)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        onOpenStatus={() => setIsStatusOpen(true)}
        trashedCount={props.trashedSheets.length}
      />

      {/* Rechts zwei Ziele: der 28er Verlaufs-Knopf mit Popover bei
          x 1204–1232 und der 32er Hilfe-Knopf ab x 1240, 8 px dazwischen. */}
      <div className="flex items-center gap-2">
        <SheetHistoryPopover
          entries={props.historyEntries}
          locale={settings.language}
          label={translations.sidebarHistory}
          emptyLabel={translations.historyEmpty}
          onRestore={props.onRestoreHistoryEntry}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => props.onOpenSyntaxHelp()}
          aria-label={translations.syntaxHelpTooltip}
          title={translations.syntaxHelpTooltip}
          className="size-8 rounded-full text-muted-foreground hover:bg-surface-hover"
        >
          <span className="text-ui font-medium">?</span>
        </Button>
      </div>

      <ShortcutsDialog
        open={isShortcutsOpen}
        onOpenChange={setIsShortcutsOpen}
      />
      <StatusDialog open={isStatusOpen} onOpenChange={setIsStatusOpen} />
      <TrashModal
        open={isTrashOpen}
        onOpenChange={setIsTrashOpen}
        trashedSheets={props.trashedSheets}
        locale={settings.language}
        translations={translations}
        onRestore={props.onRestoreSheet}
        onRequestDelete={setSheetToDelete}
      />
      <PermanentDeleteDialog
        sheet={sheetToDelete}
        translations={translations}
        onClose={() => setSheetToDelete(null)}
        onConfirm={props.onPermanentlyDeleteSheet}
      />
    </div>
  );
}
