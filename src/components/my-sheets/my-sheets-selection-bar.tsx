"use client";

import * as React from "react";
import { FolderIcon, HeartIcon, TagIcon, Trash2Icon, XIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SheetComposerTagMenu } from "@/components/my-sheets/sheet-composer-tag-menu";
import { resolveFolderDisplayName } from "@/components/sidebar/sheet-actions-dropdown";
import { TranslationDictionary } from "@/lib/i18n";
import { SheetFolder, SheetTag } from "@/types/sheets";

export interface MySheetsSelectionBarProps {
  readonly count: number;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly tags: ReadonlyArray<SheetTag>;
  readonly selectedTagIds: ReadonlyArray<string>;
  readonly translations: TranslationDictionary;
  readonly onMove: (folderId: string) => void;
  readonly onToggleTag: (tagId: string) => void;
  readonly onCreateTag: (tag: SheetTag) => void;
  readonly onFavorite: () => void;
  readonly onDelete: () => void;
  readonly onClear: () => void;
}

const ACTION_CLASS =
  "flex h-7 items-center gap-1.5 rounded-md bg-bar-button px-2 text-ui text-foreground transition-colors hover:bg-bar-button-hover";

/* Linears schwebende Leiste: links die Zahl, dann die Aktionen. Sie liegt
   mittig ueber der Liste und nur, solange etwas markiert ist. Das Tag-Menue
   ist dasselbe wie im Formular — 222 breit mit „Neuer Tag…". */
export function MySheetsSelectionBar(
  props: MySheetsSelectionBarProps
): React.JSX.Element {
  const [isTagMenuOpen, setTagMenuOpen] = React.useState<boolean>(false);
  return (
    <div className="pointer-events-auto absolute bottom-4 left-1/2 flex h-10 -translate-x-1/2 items-center gap-2 rounded-[10px] border border-hairline bg-overlay-form p-1.5 shadow-lg">
      <span className="pl-1 pr-1 text-ui text-foreground">
        {props.count} {props.translations.mySheetsSelected}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button type="button" className={ACTION_CLASS}>
              <FolderIcon className="size-4" />
              {props.translations.moveToFolder}
            </button>
          }
        />
        <DropdownMenuContent align="center" className="min-w-[180px]">
          {props.folders.map((folder) => (
            <DropdownMenuItem
              key={folder.id}
              onClick={() => props.onMove(folder.id)}
            >
              <FolderIcon className="size-4" />
              {resolveFolderDisplayName(folder, props.translations)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover open={isTagMenuOpen} onOpenChange={setTagMenuOpen}>
        <PopoverTrigger type="button" className={ACTION_CLASS}>
          <TagIcon className="size-4" />
          {props.translations.tagBulkLabel}
        </PopoverTrigger>
        <PopoverContent
          align="center"
          side="top"
          sideOffset={6}
          className="w-[222px] gap-0 rounded-lg p-1"
        >
          <SheetComposerTagMenu
            tags={props.tags}
            selectedTagIds={props.selectedTagIds}
            translations={props.translations}
            onToggleTag={props.onToggleTag}
            onCreateTag={props.onCreateTag}
            onClose={() => setTagMenuOpen(false)}
          />
        </PopoverContent>
      </Popover>
      <button type="button" onClick={props.onFavorite} className={ACTION_CLASS}>
        <HeartIcon className="size-4" />
        {props.translations.mySheetsFavorite}
      </button>
      <button type="button" onClick={props.onDelete} className={ACTION_CLASS}>
        <Trash2Icon className="size-4" />
        {props.translations.deleteSheet}
      </button>
      <button
        type="button"
        onClick={props.onClear}
        aria-label={props.translations.close}
        className="flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-bar-button-hover hover:text-foreground"
      >
        <XIcon className="size-4" />
      </button>
    </div>
  );
}
