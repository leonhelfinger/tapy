"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useTranslations } from "@/lib/settings-store";
import {
  ActiveTabItem,
  InactiveTabItem,
  ViewTabItem,
} from "@/components/quick-tab-items";
import { useTabWidth } from "@/hooks/use-tab-width";
import { SheetDocument } from "@/types/sheets";

export interface QuickSwitchTabsProps {
  readonly tabs: ReadonlyArray<SheetDocument>;
  readonly activeSheetId: string | null;
  readonly onSelectTab: (sheetId: string) => void;
  readonly onCloseTab: (sheetId: string) => void;
  readonly onOpenNewTab: () => void;
  /** „Meine Sheets": ein Tab ohne Sheet-Bezug, vor dem Schliessen zuletzt. */
  readonly viewTab?: {
    readonly label: string;
    readonly icon: React.ReactNode;
    readonly isActive: boolean;
    readonly onSelect: () => void;
    readonly onClose: () => void;
  };
}

export function QuickSwitchTabs(
  props: QuickSwitchTabsProps
): React.JSX.Element {
  const {
    tabs,
    activeSheetId,
    onSelectTab,
    onCloseTab,
    onOpenNewTab,
    viewTab,
  } = props;

  const translations = useTranslations();
  const activeIndex = tabs.findIndex((t) => t.id === activeSheetId);
  const { stripRef, toolbarRef } = useTabWidth(tabs.length + (viewTab ? 1 : 0));
  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (tabs.length === 0) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextIndex = (activeIndex + 1) % tabs.length;
        onSelectTab(tabs[nextIndex].id);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prevIndex = (activeIndex - 1 + tabs.length) % tabs.length;
        onSelectTab(tabs[prevIndex].id);
      } else if (e.key === "Home") {
        e.preventDefault();
        onSelectTab(tabs[0].id);
      } else if (e.key === "End") {
        e.preventDefault();
        onSelectTab(tabs[tabs.length - 1].id);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (tabs.length > 1 && activeIndex !== -1) {
          e.preventDefault();
          onCloseTab(tabs[activeIndex].id);
        }
      }
    },
    [tabs, activeIndex, onSelectTab, onCloseTab]
  );

  // Linear: Tab 220 breit, 4 px bis zum Plus (Tab endet bei 412, Plus bei 416).
  return (
    <div
      ref={stripRef}
      className="flex min-w-0 items-center justify-start gap-1 max-w-full [--tab-w:220px]"
    >
      <div
        role="tablist"
        aria-label={translations.quickTabsAriaLabel}
        onKeyDown={handleKeyDown}
        className="flex items-center justify-start gap-1 flex-nowrap overflow-x-auto no-scrollbar max-w-full"
      >
        {tabs.map((tab) => {
          // Liegt „Meine Sheets" oben, ist kein Sheet-Tab aktiv.
          const isActive = tab.id === activeSheetId && !viewTab?.isActive;
          if (isActive) {
            return (
              <ActiveTabItem
                key={tab.id}
                tab={tab}
                canClose={tabs.length > 1}
                closeAriaLabel={translations.closeTabAriaLabel}
                onClose={onCloseTab}
              />
            );
          }
          return (
            <InactiveTabItem
              key={tab.id}
              tab={tab}
              canClose={tabs.length > 1}
              closeAriaLabel={translations.closeTabAriaLabel}
              onClose={onCloseTab}
              onSelect={onSelectTab}
            />
          );
        })}

        {viewTab ? (
          <ViewTabItem
            label={viewTab.label}
            icon={viewTab.icon}
            isActive={viewTab.isActive}
            closeAriaLabel={translations.closeTabAriaLabel}
            onSelect={viewTab.onSelect}
            onClose={viewTab.onClose}
          />
        ) : null}
      </div>

      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Tab actions"
        className="flex items-center gap-0.5 shrink-0"
      >
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                onClick={onOpenNewTab}
                aria-label={translations.newSheet}
                className="size-7 rounded-full text-muted-foreground transition-colors hover:bg-surface-hover"
              >
                <PlusIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="bottom">
            {translations.newSheet}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
