"use client";

import * as React from "react";
import {
  CheckIcon,
  CopyIcon,
  FilesIcon,
  FolderIcon,
  HistoryIcon,
  LockIcon,
  MoreHorizontalIcon,
  PencilIcon,
  StarIcon,
  Trash2Icon,
  WifiOffIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { showToast } from "@/components/ui/toast";
import { AppLocale, TranslationDictionary } from "@/lib/i18n";
import { DEFAULT_FOLDER_ID, SheetDocument, SheetFolder } from "@/types/sheets";

/* Alles, was man mit einem Sheet tun kann, ohne die Tab-Leiste: seit die
   Aktionsgruppe dort entfallen ist, ist dieses Menue der einzige Ort fuer
   Lesemodus, Duplizieren, Verlauf, Offline und Favorit. Die Handler kommen
   aus `use-sheets` und nehmen eine Sheet-Id, wirken also auf die Zeile,
   ueber der das Menue offen ist. */
export interface SheetMenuActions {
  readonly onDuplicateSheet: (sheetId: string) => void;
  readonly onToggleFavorite: (sheetId: string) => void;
  readonly onToggleLock: (sheetId: string) => void;
  readonly onToggleOffline: (sheetId: string) => void;
  readonly onOpenHistory: (sheetId: string) => void;
}

export interface SheetEntryProps {
  readonly sheet: SheetDocument;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly isActive: boolean;
  readonly locale: AppLocale;
  readonly translations: TranslationDictionary;
  readonly sheetActions: SheetMenuActions;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onRequestRename: (sheet: SheetDocument) => void;
  readonly onDeleteSheet: (sheetId: string) => void;
  readonly onMoveSheetToFolder: (
    sheetId: string,
    targetFolderId: string
  ) => void;
}

export function resolveFolderDisplayName(
  folder: SheetFolder,
  translations: TranslationDictionary
): string {
  if (
    folder.id === DEFAULT_FOLDER_ID &&
    (folder.name === "Allgemein" || folder.name === "General")
  ) {
    return translations.defaultFolderName;
  }
  return folder.name;
}

export interface SheetActionsDropdownProps extends SheetEntryProps {
  readonly triggerElement: React.ReactElement;
  /* Nur fuer den Rechtsklick auf die Zeile: dasselbe Menue, gesteuert
     geoeffnet. Der Hover-Knopf oeffnet es weiter ueber den Trigger. */
  readonly isOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

export function SheetActionsDropdown(
  props: SheetActionsDropdownProps
): React.JSX.Element {
  const currentFolderId = props.sheet.folderId ?? DEFAULT_FOLDER_ID;
  const { translations, sheetActions } = props;

  const handleCopyContent = (): void => {
    void navigator.clipboard.writeText(props.sheet.content).then(() => {
      showToast(translations.sheetContentCopied);
    });
  };

  const handleOpenHistory = (): void => {
    // Der Verlauf haengt am aktiven Sheet: erst auswaehlen, dann oeffnen.
    props.onSelectSheet(props.sheet.id);
    sheetActions.onOpenHistory(props.sheet.id);
  };

  return (
    <DropdownMenu open={props.isOpen} onOpenChange={props.onOpenChange}>
      <DropdownMenuTrigger render={props.triggerElement}>
        <MoreHorizontalIcon className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="start"
        className="w-[222px] border-hairline bg-popover text-popover-foreground"
      >
        <DropdownMenuItem
          onClick={() => props.onRequestRename(props.sheet)}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <PencilIcon className="size-3.5" />
          {translations.renameSheet}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border/60" />
        <DropdownMenuItem
          onClick={() => sheetActions.onDuplicateSheet(props.sheet.id)}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <FilesIcon className="size-3.5" />
          {translations.sheetDuplicate}
          <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={handleCopyContent}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <CopyIcon className="size-3.5" />
          {translations.sheetCopyContent}
        </DropdownMenuItem>
        <DropdownMenuCheckboxItem
          checked={Boolean(props.sheet.isFavorite)}
          onCheckedChange={() => sheetActions.onToggleFavorite(props.sheet.id)}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <StarIcon className="size-3.5" />
          {props.sheet.isFavorite
            ? translations.sheetFavoriteRemove
            : translations.sheetFavoriteAdd}
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={Boolean(props.sheet.isLocked)}
          onCheckedChange={() => sheetActions.onToggleLock(props.sheet.id)}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <LockIcon className="size-3.5" />
          {translations.sheetReadingMode}
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={Boolean(props.sheet.isOfflineAvailable)}
          onCheckedChange={() => sheetActions.onToggleOffline(props.sheet.id)}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <WifiOffIcon className="size-3.5" />
          {translations.sheetOfflineAvailable}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator className="bg-border/60" />
        <DropdownMenuItem
          onClick={handleOpenHistory}
          className="text-popover-foreground hover:bg-surface-hover"
        >
          <HistoryIcon className="size-3.5" />
          {translations.sidebarHistory}
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border/60" />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-muted-foreground">
            {translations.moveToFolder}
          </DropdownMenuLabel>
          {props.folders.map((folder) => {
            const isCurrent = folder.id === currentFolderId;
            return (
              <DropdownMenuItem
                key={folder.id}
                disabled={isCurrent}
                onClick={() =>
                  props.onMoveSheetToFolder(props.sheet.id, folder.id)
                }
                className="text-popover-foreground hover:bg-surface-hover"
              >
                <FolderIcon className="size-3.5 text-muted-foreground" />
                <span className="flex-1 truncate">
                  {resolveFolderDisplayName(folder, translations)}
                </span>
                {isCurrent && <CheckIcon className="size-3.5 text-linear-accent" />}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="bg-border/60" />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => props.onDeleteSheet(props.sheet.id)}
        >
          <Trash2Icon className="size-3.5" />
          {translations.moveToTrash}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
