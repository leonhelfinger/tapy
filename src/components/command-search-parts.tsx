"use client";

import * as React from "react";
import { FileTextIcon, SlidersHorizontalIcon } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/lib/settings-store";
import { accountsEnabled } from "@/lib/features";
import { SheetDocument } from "@/types/sheets";

export interface GroupedSheets {
  readonly today: ReadonlyArray<SheetDocument>;
  readonly past30Days: ReadonlyArray<SheetDocument>;
  readonly older: ReadonlyArray<SheetDocument>;
}

export function partitionSheets(
  sheets: ReadonlyArray<SheetDocument>,
  query: string
): GroupedSheets {
  const now = Date.now();
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

  const filtered = query.trim()
    ? sheets.filter(
        (s) =>
          s.title.toLowerCase().includes(query.toLowerCase()) ||
          s.content.toLowerCase().includes(query.toLowerCase())
      )
    : sheets;

  const today: SheetDocument[] = [];
  const past30Days: SheetDocument[] = [];
  const older: SheetDocument[] = [];

  for (const s of filtered) {
    if (s.updatedAt >= startOfToday) {
      today.push(s);
    } else if (s.updatedAt >= thirtyDaysAgo) {
      past30Days.push(s);
    } else {
      older.push(s);
    }
  }

  return { today, past30Days, older };
}

export function SheetGroupSection(props: {
  readonly title: string;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly selectedId: string | null;
  readonly onHover: (sheet: SheetDocument) => void;
  readonly onSelect: (sheet: SheetDocument) => void;
}): React.JSX.Element | null {
  if (props.sheets.length === 0) return null;
  return (
    <div className="flex flex-col py-1">
      <span className="px-3 py-1 text-meta font-medium uppercase tracking-[0.04em] text-muted-foreground">
        {props.title}
      </span>
      {props.sheets.map((sheet) => {
        const isSelected = sheet.id === props.selectedId;
        return (
          <button
            key={sheet.id}
            type="button"
            onMouseEnter={() => props.onHover(sheet)}
            onClick={() => props.onSelect(sheet)}
            className={cn(
              "flex h-(--height-palette-row) w-full items-center justify-between gap-2 rounded-md px-3 text-ui text-left transition-colors duration-100",
              isSelected
                ? "bg-surface-selected-overlay font-medium text-foreground"
                : "text-muted-foreground hover:bg-surface-hover"
            )}
          >
            <div className="flex min-w-0 items-center gap-2">
              <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{sheet.title}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function SearchModalFooter(): React.JSX.Element {
  const translations = useTranslations();
  return (
    <div className="flex items-center justify-between border-t border-hairline px-3 py-2 text-meta text-muted-foreground">
      <div className="flex items-center gap-4">
        <span className="flex items-center gap-1.5">
          <kbd className="shrink-0 whitespace-nowrap rounded-sm border border-chip-border bg-chip-surface px-1.5 py-0.5 text-meta font-mono tracking-tight text-muted-foreground">
            ⌘ ↵
          </kbd>
          <span>{translations.commandSearchOpenInNewTab}</span>
        </span>
        {accountsEnabled && (
          <span className="flex items-center gap-1.5">
            <kbd className="shrink-0 whitespace-nowrap rounded-sm border border-chip-border bg-chip-surface px-1.5 py-0.5 text-meta font-mono tracking-tight text-muted-foreground">
              ⌘ L
            </kbd>
            <span>{translations.commandSearchCopyLink}</span>
          </span>
        )}
        <span className="hidden sm:flex items-center gap-1.5">
          <kbd className="shrink-0 whitespace-nowrap rounded-sm border border-chip-border bg-chip-surface px-1.5 py-0.5 text-meta font-mono tracking-tight text-muted-foreground">
            ⌘ K
          </kbd>
          <span>{translations.commandSearchLabel}</span>
        </span>
      </div>
      <SlidersHorizontalIcon className="size-3.5 text-muted-foreground" />
    </div>
  );
}

export function PreviewPane(props: {
  readonly sheet: SheetDocument | null;
}): React.JSX.Element {
  const { sheet } = props;
  const translations = useTranslations();
  if (!sheet) {
    return (
      <div className="flex w-[360px] shrink-0 items-center justify-center border-l border-hairline p-6 text-ui text-muted-foreground">
        {translations.commandSearchSelectPreview}
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col overflow-hidden border-l border-hairline p-4">
      <div className="flex items-center gap-2 border-b border-hairline pb-2">
        <FileTextIcon className="size-4 text-primary" />
        <span className="truncate text-ui font-medium text-foreground">
          {sheet.title}
        </span>
      </div>
      <ScrollArea className="flex-1 pt-3 pb-6">
        <pre className="font-mono text-meta whitespace-pre-wrap text-muted-foreground pb-4">
          {sheet.content || translations.commandSearchEmptySheet}
        </pre>
      </ScrollArea>
    </div>
  );
}
