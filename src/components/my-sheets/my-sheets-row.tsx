"use client";

import * as React from "react";
import { FileTextIcon, FolderIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { SheetDocument, SheetTag } from "@/types/sheets";
import { SheetTagChip, SheetTagOverflowChip } from "./sheet-tag-chip";

const MAX_VISIBLE_TAGS = 3;

export interface MySheetsRowProps {
  readonly sheet: SheetDocument;
  readonly folderName: string | null;
  readonly tags: ReadonlyArray<SheetTag>;
  readonly dateLabel: string;
  readonly isSelected: boolean;
  readonly selectLabel: string;
  readonly menu: React.ReactNode;
  readonly onOpen: () => void;
  readonly onToggleSelect: (event: React.MouseEvent) => void;
  readonly onSelectWithRange: (event: React.MouseEvent) => void;
  readonly onOpenMenu: () => void;
}

/* Eine Zeile wie in Linears „My issues": Hover-Checkbox, gedimmtes
   Sheet-Zeichen, Titel, rechts Ordner-Chip und Datum; „…" erst im Hover.
   Markiert wird nur die Flaeche — kein Rahmen, keine zweite Kante. */
export function MySheetsRow(props: MySheetsRowProps): React.JSX.Element {
  return (
    <div
      data-selected={props.isSelected ? "true" : "false"}
      onContextMenu={(event) => {
        event.preventDefault();
        props.onOpenMenu();
      }}
      className={
        props.isSelected
          ? "group/row relative flex h-11 items-center gap-2.5 -mx-px bg-row-selected pl-0 pr-0"
          : "group/row relative flex h-11 items-center gap-2.5 -mx-px pl-0 pr-0 transition-colors hover:bg-row-hover"
      }
    >
      <Checkbox
        checked={props.isSelected}
        onCheckedChange={() => undefined}
        onClick={props.onToggleSelect}
        aria-label={`${props.selectLabel}: ${props.sheet.title}`}
        className="size-3.5 opacity-0 transition-opacity group-hover/row:opacity-100 data-checked:opacity-100 group-has-[:focus-visible]/row:opacity-100"
      />
      <button
        type="button"
        onClick={(event) => {
          if (event.shiftKey || event.metaKey || event.ctrlKey) {
            props.onSelectWithRange(event);
            return;
          }
          props.onOpen();
        }}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
      >
        <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate text-ui text-foreground">
          {props.sheet.title}
        </span>
      </button>
      {props.tags.length > 0 ? (
        /* Zwischen Tags und Ordner-Chip 6 statt der 10 der Zeile (§6k). */
        <div className="-mr-1 flex shrink-0 items-center gap-1.5">
          {props.tags.slice(0, MAX_VISIBLE_TAGS).map((tag) => (
            <SheetTagChip key={tag.id} tag={tag} />
          ))}
          {props.tags.length > MAX_VISIBLE_TAGS ? (
            <SheetTagOverflowChip count={props.tags.length - MAX_VISIBLE_TAGS} />
          ) : null}
        </div>
      ) : null}
      {props.folderName ? (
        <span className="flex h-(--height-chip) shrink-0 items-center gap-1 rounded-full bg-chip-surface px-2 text-chip text-muted-foreground">
          <FolderIcon className="size-3" />
          {props.folderName}
        </span>
      ) : null}
      <span className="shrink-0 text-chip text-muted-foreground transition-opacity group-hover/row:opacity-0">
        {props.dateLabel}
      </span>
      <span className="absolute right-0 top-1/2 -translate-y-1/2 opacity-0 transition-opacity focus-within:opacity-100 group-hover/row:opacity-100">
        {props.menu}
      </span>
    </div>
  );
}
