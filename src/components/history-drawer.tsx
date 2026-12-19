"use client";

import * as React from "react";
import {
  ClockIcon,
  FileTextIcon,
  HistoryIcon,
  RotateCcwIcon,
  UserIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AppLocale } from "@/lib/i18n";
import { formatRelativeTimestamp } from "@/lib/sheet-utils";
import { SheetDocument, SheetHistoryEntry } from "@/types/sheets";

export interface HistoryDrawerProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly sheet: SheetDocument;
  readonly onRestoreVersion?: (entry: SheetHistoryEntry) => void;
  readonly locale?: AppLocale;
}

export function HistoryDrawer(props: HistoryDrawerProps): React.JSX.Element {
  const { open, onOpenChange, sheet, onRestoreVersion, locale = "de" } = props;
  const isEnglish = locale === "en";

  const wordsCount = React.useMemo(() => {
    return sheet.content.trim()
      ? sheet.content.trim().split(/\s+/).filter(Boolean).length
      : 0;
  }, [sheet.content]);

  const historyEntries: ReadonlyArray<SheetHistoryEntry> = React.useMemo(() => {
    if (sheet.history && sheet.history.length > 0) {
      return sheet.history;
    }
    return [
      {
        id: "initial-snapshot",
        timestamp: sheet.updatedAt,
        title: sheet.title,
        content: sheet.content,
        characterCount: sheet.content.length,
        wordCount: wordsCount,
        editedBy: isEnglish ? "Current author" : "Aktueller Autor",
      },
    ];
  }, [sheet, wordsCount, isEnglish]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-4 p-5 sm:max-w-md"
      >
        <SheetHeader>
          <div className="flex items-center gap-2">
            <HistoryIcon className="size-4 text-primary" />
            <SheetTitle>
              {isEnglish ? "Updates & History" : "Verlauf & Versionen"}
            </SheetTitle>
          </div>
          <SheetDescription className="truncate font-medium text-foreground">
            {sheet.title}
          </SheetDescription>
        </SheetHeader>

        <div className="rounded-md border border-hairline bg-muted/30 p-3 text-ui">
          <div className="flex items-center justify-between pb-1.5 text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ClockIcon className="size-3.5" />
              {isEnglish ? "Last edited:" : "Zuletzt bearbeitet:"}
            </span>
            <span className="font-medium text-foreground">
              {formatRelativeTimestamp(sheet.updatedAt, locale)}
            </span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <FileTextIcon className="size-3.5" />
              {isEnglish ? "Statistics:" : "Statistik:"}
            </span>
            <span className="font-medium text-foreground">
              {wordsCount} {isEnglish ? "words" : "Wörter"} ·{" "}
              {sheet.content.length} {isEnglish ? "chars" : "Zeichen"}
            </span>
          </div>
        </div>

        <Separator />

        <div className="flex flex-1 flex-col overflow-hidden">
          <span className="px-1 pb-2 text-meta font-medium text-muted-foreground">
            {isEnglish ? "Version snapshots" : "Änderungsverlauf"}
          </span>
          <ScrollArea className="flex-1 pr-3">
            <div className="flex flex-col gap-2.5">
              {historyEntries.map((entry, index) => (
                <div
                  key={entry.id}
                  className="group flex flex-col gap-1.5 rounded-md border border-border/50 bg-card p-3 transition-colors hover:border-primary/40 hover:bg-surface-hover"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-ui font-medium text-foreground">
                      <UserIcon className="size-3 text-muted-foreground" />
                      {entry.editedBy || (isEnglish ? "Author" : "Autor")}
                      {index === 0 && (
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-meta text-primary font-normal">
                          {isEnglish ? "Current" : "Aktuell"}
                        </span>
                      )}
                    </span>
                    <span className="text-meta text-muted-foreground">
                      {formatRelativeTimestamp(entry.timestamp, locale)}
                    </span>
                  </div>

                  <p className="line-clamp-2 font-mono text-meta text-muted-foreground bg-muted/60 rounded p-1.5">
                    {entry.content.slice(0, 120) || (
                      <span className="italic text-muted-foreground">
                        {isEnglish ? "(empty content)" : "(leerer Inhalt)"}
                      </span>
                    )}
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-meta text-muted-foreground">
                      {entry.wordCount} {isEnglish ? "words" : "Wörter"} ·{" "}
                      {entry.characterCount} {isEnglish ? "chars" : "Zeichen"}
                    </span>
                    {onRestoreVersion && index > 0 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          onRestoreVersion(entry);
                          onOpenChange(false);
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <RotateCcwIcon data-icon="inline-start" />
                        {isEnglish ? "Restore" : "Wiederherstellen"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </SheetContent>
    </Sheet>
  );
}
