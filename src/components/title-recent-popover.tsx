"use client";

import * as React from "react";
import { FileTextIcon, SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { AppLocale } from "@/lib/i18n";
import { formatRelativeTimestamp } from "@/lib/sheet-utils";
import { useTranslations } from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import { SheetDocument } from "@/types/sheets";

export interface TitleRecentPopoverProps {
  readonly currentSheet: SheetDocument;
  readonly recentSheets: ReadonlyArray<SheetDocument>;
  readonly totalSheetsCount: number;
  readonly folderName?: string;
  readonly locale?: AppLocale;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onOpenFullSearch: () => void;
  readonly onRenameTitle: () => void;
  /* Optionaler Ausloeser: die Kopfleiste haengt einen Icon-Knopf davor,
     der Editor-Header seinen Titel-Knopf. */
  readonly trigger?: React.ReactElement;
  /* Die Kopfleiste zeigt die reine Liste; "Umbenennen" gehoert zum Titel. */
  readonly showRename?: boolean;
}

function RecentSheetItem(props: {
  readonly sheet: SheetDocument;
  readonly isCurrent: boolean;
  readonly locale: AppLocale;
  readonly onSelect: (id: string) => void;
}): React.JSX.Element {
  const { sheet, isCurrent, locale, onSelect } = props;
  return (
    <button
      type="button"
      onClick={() => onSelect(sheet.id)}
      className={cn(
        "flex h-7 w-full items-center justify-between gap-2 rounded-md px-2 text-ui text-left transition-colors",
        isCurrent
          ? "bg-surface-selected font-medium text-foreground"
          : "hover:bg-surface-hover text-foreground"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{sheet.title}</span>
      </div>
      <span
        suppressHydrationWarning
        className="shrink-0 text-muted-foreground text-meta"
      >
        {formatRelativeTimestamp(sheet.updatedAt, locale)}
      </span>
    </button>
  );
}

export function TitleRecentPopover(
  props: TitleRecentPopoverProps
): React.JSX.Element {
  const {
    currentSheet,
    recentSheets,
    totalSheetsCount,
    folderName,
    locale = "de",
    onSelectSheet,
    onOpenFullSearch,
    onRenameTitle,
    trigger,
    showRename = true,
  } = props;
  const [open, setOpen] = React.useState(false);
  const translations = useTranslations();

  const topRecent = React.useMemo(() => {
    return recentSheets.slice(0, 5);
  }, [recentSheets]);

  const remainingCount = Math.max(0, totalSheetsCount - topRecent.length);

  const handleSelect = (sheetId: string): void => {
    onSelectSheet(sheetId);
    setOpen(false);
  };

  const handleOpenSearch = (): void => {
    setOpen(false);
    onOpenFullSearch();
  };

  const fullPath = folderName
    ? `${folderName} / ${currentSheet.title}`
    : currentSheet.title;

  const titleTrigger = (
    <button
      type="button"
      title={fullPath}
      className="flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-ui text-muted-foreground transition-colors hover:bg-surface-hover cursor-pointer"
    >
      {folderName && (
        <span className="text-muted-foreground font-normal shrink-0">
          {folderName} /
        </span>
      )}
      <span className="font-medium text-foreground truncate max-w-[180px] sm:max-w-xs">
        {currentSheet.title}
      </span>
    </button>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger ?? titleTrigger} />
      <PopoverContent align="start" className="w-72 p-2">
        <div className="flex items-center justify-between pb-1.5 px-2 border-b border-hairline">
          <span className="text-meta font-medium text-muted-foreground">
            {translations.recentSheetsTitle}
          </span>
          {showRename ? (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setOpen(false);
                onRenameTitle();
              }}
              className="h-5 px-1.5 text-ui text-muted-foreground"
            >
              {translations.recentSheetsRename}
            </Button>
          ) : null}
        </div>
        <div className="flex flex-col gap-0.5 py-1">
          {topRecent.map((sheet) => (
            <RecentSheetItem
              key={sheet.id}
              sheet={sheet}
              isCurrent={sheet.id === currentSheet.id}
              locale={locale}
              onSelect={handleSelect}
            />
          ))}
        </div>
        {remainingCount > 0 && (
          <div className="border-t border-hairline pt-1">
            <button
              type="button"
              onClick={handleOpenSearch}
              className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-ui font-medium text-primary transition-colors hover:bg-primary/10"
            >
              <SearchIcon className="size-3.5" />
              <span>
                {translations.recentSheetsMore.replace(
                  "{count}",
                  String(remainingCount)
                )}
              </span>
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
