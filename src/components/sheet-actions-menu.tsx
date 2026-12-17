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
import { SheetDocument, SheetFolder } from "@/types/sheets";

export interface SheetActionsMenuProps {
  readonly sheet: SheetDocument;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly isEnglish?: boolean;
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
  readonly isEnglish: boolean;
}): React.JSX.Element {
  const { wordsCount, charsCount, authorName, isEnglish } = props;
  return (
    <div className="flex flex-col gap-0.5 px-2 py-1.5 text-meta text-muted-foreground">
      <span>
        {wordsCount} {isEnglish ? "words" : "Wörter"} · {charsCount}{" "}
        {isEnglish ? "characters" : "Zeichen"}
      </span>
      <span className="truncate">
        {isEnglish ? "Last edited by" : "Zuletzt bearbeitet von"} {authorName}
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
              <span className="flex-1 truncate">{folder.name}</span>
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
  const { sheet, folders, isEnglish = false } = props;
  const [filter, setFilter] = React.useState<string>("");

  const wordsCount = React.useMemo(() => {
    return sheet.content.trim()
      ? sheet.content.trim().split(/\s+/).filter(Boolean).length
      : 0;
  }, [sheet.content]);

  const matches = (label: string): boolean => {
    if (!filter.trim()) return true;
    return label.toLowerCase().includes(filter.toLowerCase());
  };

  const authorName = sheet.history?.[0]?.editedBy ?? (isEnglish ? "You" : "Du");

  return (
    <DropdownMenu onOpenChange={(open) => !open && setFilter("")}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={isEnglish ? "More actions" : "Weitere Aktionen"}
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
          placeholder={isEnglish ? "Search actions..." : "Aktionen suchen..."}
        />
        <DropdownMenuGroup className="py-1">
          {accountsEnabled &&
            matches(isEnglish ? "Copy link" : "Link kopieren") && (
              <DropdownMenuItem onClick={props.onCopyLink}>
                <LinkIcon className="size-4" />
                <span className="flex-1">
                  {isEnglish ? "Copy link" : "Link kopieren"}
                </span>
                <kbd className="text-meta font-mono tracking-tight text-muted-foreground bg-chip-surface border border-chip-border px-1 py-0.5 rounded">
                  ⌘L
                </kbd>
              </DropdownMenuItem>
            )}
          {matches(isEnglish ? "Copy content" : "Inhalt kopieren") && (
            <DropdownMenuItem onClick={props.onCopyContent}>
              <CopyIcon className="size-4" />
              <span className="flex-1">
                {isEnglish ? "Copy content" : "Inhalt kopieren"}
              </span>
            </DropdownMenuItem>
          )}
          {matches(isEnglish ? "Duplicate" : "Duplizieren") && (
            <DropdownMenuItem onClick={props.onDuplicate}>
              <FilesIcon className="size-4" />
              <span className="flex-1">
                {isEnglish ? "Duplicate" : "Duplizieren"}
              </span>
              <kbd className="text-meta font-mono tracking-tight text-muted-foreground bg-chip-surface border border-chip-border px-1 py-0.5 rounded">
                ⌘D
              </kbd>
            </DropdownMenuItem>
          )}
          {matches(isEnglish ? "Move to..." : "Verschieben nach...") && (
            <MoveFolderSubmenu
              folders={folders}
              currentFolderId={sheet.folderId}
              onMoveToFolder={props.onMoveToFolder}
              label={isEnglish ? "Move to..." : "Verschieben nach..."}
            />
          )}
          {matches(isEnglish ? "Version history" : "Änderungsverlauf") && (
            <DropdownMenuItem onClick={props.onOpenHistory}>
              <HistoryIcon className="size-4" />
              <span>{isEnglish ? "Version history" : "Änderungsverlauf"}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <div className="flex flex-col gap-1 px-2 py-1.5 text-ui">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-foreground">
              <WifiOffIcon className="size-3.5 text-muted-foreground" />
              {isEnglish ? "Offline available" : "Offline verfügbar"}
            </span>
            <Switch
              checked={Boolean(sheet.isOfflineAvailable)}
              onCheckedChange={props.onToggleOffline}
              aria-label="Offline available"
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-foreground">
              <LockIcon className="size-3.5 text-muted-foreground" />
              {isEnglish ? "Lock sheet" : "Sheet sperren"}
            </span>
            <Switch
              checked={Boolean(sheet.isLocked)}
              onCheckedChange={props.onToggleLock}
              aria-label="Lock sheet"
            />
          </div>
        </div>
        <DropdownMenuSeparator />
        {matches(
          isEnglish ? "Move to trash" : "In den Papierkorb verschieben"
        ) && (
          <DropdownMenuItem variant="destructive" onClick={props.onDelete}>
            <Trash2Icon className="size-4" />
            <span>
              {isEnglish ? "Move to trash" : "In den Papierkorb verschieben"}
            </span>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <MenuStatsFooter
          wordsCount={wordsCount}
          charsCount={sheet.content.length}
          authorName={authorName}
          isEnglish={isEnglish}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
