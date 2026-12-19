"use client";

import * as React from "react";
import { Columns2Icon, FilePlusIcon, SearchIcon } from "lucide-react";
import {
  GroupedSheets,
  partitionSheets,
  PreviewPane,
  SearchModalFooter,
  SheetGroupSection,
} from "@/components/command-search-parts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { SheetDocument } from "@/types/sheets";

export { partitionSheets, SheetGroupSection, SearchModalFooter, PreviewPane };
export type { GroupedSheets };

export interface CommandSearchModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly isEnglish?: boolean;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onOpenInNewTab: (sheetId: string) => void;
  readonly onCreateNewSheet: () => void;
  readonly onCopyLink: (sheetId: string) => void;
}

export function CommandSearchModal(
  props: CommandSearchModalProps
): React.JSX.Element {
  const {
    open,
    onOpenChange,
    sheets,
    isEnglish = false,
    onSelectSheet,
    onOpenInNewTab,
    onCreateNewSheet,
    onCopyLink,
  } = props;

  const [query, setQuery] = React.useState<string>("");
  const [showPreview, setShowPreview] = React.useState<boolean>(true);
  const selectionKey = React.useMemo(
    () =>
      `${query}\u0000${open ? "1" : "0"}\u0000${sheets
        .map((sheet) => sheet.id)
        .join("\u0000")}`,
    [query, sheets, open]
  );
  const [selection, setSelection] = React.useState<{
    readonly key: string;
    readonly index: number;
  }>(() => ({ key: selectionKey, index: 0 }));
  const selectedIndex = selection.key === selectionKey ? selection.index : 0;

  const grouped = React.useMemo(
    () => partitionSheets(sheets, query),
    [sheets, query]
  );
  const visibleSheets = React.useMemo(
    () => [...grouped.today, ...grouped.past30Days, ...grouped.older],
    [grouped]
  );
  const activeIndex =
    visibleSheets.length === 0
      ? -1
      : Math.min(selectedIndex, visibleSheets.length - 1);
  const activePreview =
    activeIndex >= 0 ? (visibleSheets[activeIndex] ?? null) : null;

  const setSelectedIndex = (nextIndex: number): void => {
    setSelection({ key: selectionKey, index: nextIndex });
  };

  const handleSelect = (sheet: SheetDocument, inNewTab = false): void => {
    if (inNewTab) {
      onOpenInNewTab(sheet.id);
    } else {
      onSelectSheet(sheet.id);
    }
    onOpenChange(false);
  };

  const handleHover = (sheet: SheetDocument): void => {
    const index = visibleSheets.findIndex((entry) => entry.id === sheet.id);
    if (index >= 0) setSelectedIndex(index);
  };

  const moveSelection = (nextIndex: number): void => {
    if (visibleSheets.length === 0) return;
    const length = visibleSheets.length;
    setSelectedIndex(((nextIndex % length) + length) % length);
  };

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === "ArrowDown" && visibleSheets.length > 0) {
      e.preventDefault();
      moveSelection(activeIndex + 1);
    } else if (e.key === "ArrowUp" && visibleSheets.length > 0) {
      e.preventDefault();
      moveSelection(activeIndex - 1);
    } else if (e.key === "Home" && visibleSheets.length > 0) {
      e.preventDefault();
      setSelectedIndex(0);
    } else if (e.key === "End" && visibleSheets.length > 0) {
      e.preventDefault();
      setSelectedIndex(visibleSheets.length - 1);
    } else if (e.key === "Enter" && activePreview) {
      e.preventDefault();
      handleSelect(activePreview, e.metaKey || e.ctrlKey);
    } else if (e.key === "l" && (e.metaKey || e.ctrlKey) && activePreview) {
      e.preventDefault();
      onCopyLink(activePreview.id);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="h-[450px] w-[720px] max-w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0 transition-all duration-200 sm:max-w-[min(720px,calc(100vw-2rem))]"
        onKeyDown={handleKeyDown}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Command Search</DialogTitle>
          <DialogDescription>
            Search and open sheets in tabs or view previews
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between border-b border-hairline px-3 py-1.5">
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEnglish ? "Search sheets..." : "Sheets durchsuchen..."
              }
              data-palette-input=""
              className="h-8 border-hairline-strong bg-chip-surface ps-7 text-ui"
              autoFocus
            />
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setShowPreview((prev) => !prev)}
            aria-label="Toggle preview"
            className={cn(
              "text-muted-foreground",
              showPreview && "bg-surface-selected text-foreground"
            )}
          >
            <Columns2Icon className="size-4" />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1">
          <ScrollArea className="flex-1 p-2">
            <div className="flex flex-col gap-0.5 pb-2">
              <button
                type="button"
                onClick={() => {
                  onCreateNewSheet();
                  onOpenChange(false);
                }}
                className="flex h-(--height-palette-row) w-full items-center gap-2 rounded-md px-3 text-ui font-medium text-foreground transition-colors duration-100 hover:bg-surface-hover"
              >
                <FilePlusIcon className="size-4 text-primary" />
                <span>{isEnglish ? "New sheet" : "Neues Sheet"}</span>
              </button>
            </div>
            <SheetGroupSection
              title={isEnglish ? "Today" : "Heute"}
              sheets={grouped.today}
              selectedId={activePreview?.id ?? null}
              onHover={handleHover}
              onSelect={(s) => handleSelect(s, false)}
            />
            <SheetGroupSection
              title={isEnglish ? "Past 30 days" : "Letzte 30 Tage"}
              sheets={grouped.past30Days}
              selectedId={activePreview?.id ?? null}
              onHover={handleHover}
              onSelect={(s) => handleSelect(s, false)}
            />
            <SheetGroupSection
              title={isEnglish ? "Older" : "Älter"}
              sheets={grouped.older}
              selectedId={activePreview?.id ?? null}
              onHover={handleHover}
              onSelect={(s) => handleSelect(s, false)}
            />
          </ScrollArea>

          {showPreview && (
            <PreviewPane sheet={activePreview} isEnglish={isEnglish} />
          )}
        </div>

        <SearchModalFooter isEnglish={isEnglish} />
      </DialogContent>
    </Dialog>
  );
}
