"use client";

import * as React from "react";
import { HistoryIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { AppLocale } from "@/lib/i18n";
import { SheetHistoryEntry } from "@/types/sheets";

export interface SheetHistoryPopoverProps {
  readonly entries: ReadonlyArray<SheetHistoryEntry>;
  readonly locale: AppLocale;
  readonly label: string;
  readonly emptyLabel: string;
  readonly onRestore: (entry: SheetHistoryEntry) => void;
}

const MAX_ENTRIES = 15;

/* Der Verlauf des aktiven Sheets als Popover ueber dem Fussleisten-Knopf:
   letzte 15 Eintraege, Zeit links, Titel einzeilig, Zeichenzahl rechts mit
   Vorzeichen zur Vorversion. Ein Klick setzt Titel und Inhalt zurueck; den
   Stand davor sichert der Aufrufer, bevor er schreibt. */
export function SheetHistoryPopover(
  props: SheetHistoryPopoverProps
): React.JSX.Element {
  const { entries, locale, label, emptyLabel, onRestore } = props;
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const hasEntries = entries.length > 0;
  const visible = entries.slice(0, MAX_ENTRIES);

  const formatTime = React.useCallback(
    (timestamp: number) =>
      new Date(timestamp).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }),
    [locale]
  );

  const formatCount = React.useCallback(
    (entry: SheetHistoryEntry, next?: SheetHistoryEntry) => {
      const formatter = new Intl.NumberFormat(locale);
      const count = formatter.format(entry.characterCount);
      if (!next || next.characterCount === entry.characterCount) return count;
      const delta = entry.characterCount - next.characterCount;
      const sign = delta > 0 ? "+" : "\u2212";
      return `${sign}${formatter.format(Math.abs(delta))}`;
    },
    [locale]
  );

  const icon = <HistoryIcon className="size-4" />;

  if (!hasEntries) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={label}
        title={label}
        aria-disabled
        className="size-7 rounded-full text-muted-foreground aria-disabled:opacity-50"
      >
        {icon}
      </Button>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger
        aria-label={label}
        title={label}
        className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-hover"
      >
        {icon}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={6}
        className="w-80 rounded-[10px] border border-hairline bg-card p-0"
      >
        <div className="px-3 py-2 text-ui font-medium text-muted-foreground">
          {label}
        </div>
        <div className="flex max-h-64 flex-col overflow-y-auto pb-1">
          {visible.map((entry, index) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => {
                onRestore(entry);
                setIsOpen(false);
              }}
              className="flex h-8 items-center gap-2 px-3 text-start hover:bg-surface-hover"
            >
              <span className="w-9 shrink-0 text-ui text-muted-foreground">
                {formatTime(entry.timestamp)}
              </span>
              <span className="min-w-0 flex-1 truncate text-ui text-foreground">
                {entry.title || emptyLabel}
              </span>
              <span className="shrink-0 text-[12px] leading-4 text-muted-foreground">
                {formatCount(entry, visible[index + 1])}
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
