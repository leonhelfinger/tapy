"use client";

import * as React from "react";
import {
  CheckIcon,
  CopyIcon,
  FilesIcon,
  FolderIcon,
  HistoryIcon,
  LinkIcon,
  LockIcon,
  MoreHorizontalIcon,
  SearchIcon,
  Trash2Icon,
  WifiOffIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { accountsEnabled } from "@/lib/features";
import { useTranslations } from "@/lib/settings-store";
import { resolveFolderDisplayName } from "@/components/sidebar/sheet-actions-dropdown";
import { SheetDocument, SheetFolder } from "@/types/sheets";

export interface SheetActionsMenuProps {
  readonly sheet: SheetDocument;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly onCopyLink: () => void;
  readonly onCopyContent: () => void;
  readonly onDuplicate: () => void;
  readonly onMoveToFolder: (folderId: string) => void;
  readonly onOpenHistory: () => void;
  readonly onToggleOffline: () => void;
  readonly onToggleLock: () => void;
  readonly onDelete: () => void;
}

function MenuStatsFooter(props: {
  readonly wordsCount: number;
  readonly charsCount: number;
  readonly authorName: string;
}): React.JSX.Element {
  const translations = useTranslations();
  const { wordsCount, charsCount, authorName } = props;
  return (
    <div className="flex flex-col gap-0.5 px-2 py-1.5 text-meta text-muted-foreground">
      <span>
        {wordsCount} {translations.historyWords} · {charsCount}{" "}
        {translations.historyChars}
      </span>
      <span className="truncate">
        {translations.sheetMenuLastEditedBy} {authorName}
      </span>
    </div>
  );
}

function ActionsSearchInput(props: {
  readonly value: string;
  readonly onChange: (val: string) => void;
  readonly placeholder: string;
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-1.5 border-b border-hairline px-2 py-1.5">
      <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
      <Input
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        placeholder={props.placeholder}
        className="h-6 border-0 bg-transparent p-0 text-ui shadow-none"
      />
    </div>
  );
}

function MoveFolderSubmenu(props: {
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly currentFolderId?: string;
  readonly onMoveToFolder: (folderId: string) => void;
  readonly label: string;
}): React.JSX.Element {
  const translations = useTranslations();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <FolderIcon className="size-4" />
        <span>{props.label}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-48">
        {props.folders.map((folder) => {
          const isSelected = props.currentFolderId === folder.id;
          return (
            <DropdownMenuItem
              key={folder.id}
              onClick={() => props.onMoveToFolder(folder.id)}
            >
              <FolderIcon className="size-3.5" />
              <span className="flex-1 truncate">
                {resolveFolderDisplayName(folder, translations)}
              </span>
              {isSelected && <CheckIcon className="size-3.5 text-primary" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

export function SheetActionsMenu(
  props: SheetActionsMenuProps
): React.JSX.Element {
  const { sheet, folders } = props;
  const translations = useTranslations();
  const [filter, setFilter] = React.useState<string>("");
  const wordsCount = sheet.content.trim()
    ? sheet.content.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const matches = (label: string): boolean => {
    if (!filter.trim()) return true;
    return label.toLowerCase().includes(filter.toLowerCase());
  };

  const authorName = sheet.history?.[0]?.editedBy ?? translations.sheetMenuYou;
  const labels = {
    copyLink: translations.commandSearchCopyLink,
    copyContent: translations.sheetMenuCopyContent,
    duplicate: translations.sheetDuplicate,
    move: translations.moveToFolder,
    history: translations.sheetMenuVersionHistory,
    offline: translations.sheetOfflineAvailable,
    lock: translations.sheetMenuLockSheet,
    trash: translations.moveToTrash,
  };

  return (
    <DropdownMenu onOpenChange={(open) => !open && setFilter("")}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={translations.sheetMenuMoreActions}
            className="size-7 rounded-md hover:bg-surface-hover transition-colors text-muted-foreground"
          >
            <MoreHorizontalIcon className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-64">
        <ActionsSearchInput
          value={filter}
          onChange={setFilter}
          placeholder={translations.sheetMenuSearchActions}
        />
        <DropdownMenuGroup className="py-1">
          {accountsEnabled && matches(labels.copyLink) && (
            <DropdownMenuItem onClick={props.onCopyLink}>
              <LinkIcon className="size-4" />
              <span className="flex-1">{labels.copyLink}</span>
              <kbd className="text-meta font-mono tracking-tight text-muted-foreground bg-chip-surface border border-chip-border px-1 py-0.5 rounded">
                ⌘L
              </kbd>
            </DropdownMenuItem>
          )}
          {matches(labels.copyContent) && (
            <DropdownMenuItem onClick={props.onCopyContent}>
              <CopyIcon className="size-4" />
              <span className="flex-1">{labels.copyContent}</span>
            </DropdownMenuItem>
          )}
          {matches(labels.duplicate) && (
            <DropdownMenuItem onClick={props.onDuplicate}>
              <FilesIcon className="size-4" />
              <span className="flex-1">{labels.duplicate}</span>
              <kbd className="text-meta font-mono tracking-tight text-muted-foreground bg-chip-surface border border-chip-border px-1 py-0.5 rounded">
                ⌘D
              </kbd>
            </DropdownMenuItem>
          )}
          {matches(labels.move) && (
            <MoveFolderSubmenu
              folders={folders}
              currentFolderId={sheet.folderId}
              onMoveToFolder={props.onMoveToFolder}
              label={labels.move}
            />
          )}
          {matches(labels.history) && (
            <DropdownMenuItem onClick={props.onOpenHistory}>
              <HistoryIcon className="size-4" />
              <span>{labels.history}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <div className="flex flex-col gap-1 px-2 py-1.5 text-ui">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-foreground">
              <WifiOffIcon className="size-3.5 text-muted-foreground" />
              {labels.offline}
            </span>
            <Switch
              checked={Boolean(sheet.isOfflineAvailable)}
              onCheckedChange={props.onToggleOffline}
              aria-label={labels.offline}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-foreground">
              <LockIcon className="size-3.5 text-muted-foreground" />
              {labels.lock}
            </span>
            <Switch
              checked={Boolean(sheet.isLocked)}
              onCheckedChange={props.onToggleLock}
              aria-label={labels.lock}
            />
          </div>
        </div>
        <DropdownMenuSeparator />
        {matches(labels.trash) && (
          <DropdownMenuItem variant="destructive" onClick={props.onDelete}>
            <Trash2Icon className="size-4" />
            <span>{labels.trash}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <MenuStatsFooter
          wordsCount={wordsCount}
          charsCount={sheet.content.length}
          authorName={authorName}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
