"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MySheetsFilter } from "@/hooks/use-shell-view";
import { TranslationDictionary } from "@/lib/i18n";

const FILTER_IDS = ["all", "recent", "favorites"] as const;

export interface MySheetsToolbarProps {
  readonly filter: MySheetsFilter;
  readonly onFilterChange: (filter: MySheetsFilter) => void;
  readonly onCreateSheet: () => void;
  readonly translations: TranslationDictionary;
}

/* Titelzeile und die drei Filter-Pillen: alles, was ueber der Liste steht. */
export function MySheetsToolbar(
  props: MySheetsToolbarProps
): React.JSX.Element {
  const { translations } = props;
  const labels: Record<MySheetsFilter, string> = {
    all: translations.mySheetsFilterAll,
    recent: translations.mySheetsFilterRecent,
    favorites: translations.mySheetsFilterFavorites,
  };

  return (
    <>
      <header className="flex h-11 shrink-0 items-center gap-2 pl-4 pr-4">
        <h2 className="truncate text-display leading-7 font-medium tracking-tight text-foreground">
          {translations.mySheets}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          onClick={props.onCreateSheet}
          className="ml-auto shrink-0 text-muted-foreground"
        >
          <PlusIcon className="size-4" />
          {translations.newSheet}
        </Button>
      </header>

      <div
        role="group"
        aria-label={translations.mySheets}
        className="flex shrink-0 items-center gap-2 px-4 pb-3 pt-3"
      >
        {FILTER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={props.filter === id}
            onClick={() => props.onFilterChange(id)}
            className={
              props.filter === id
                ? "flex h-7 items-center rounded-full border border-hairline bg-surface-hover px-3 text-ui font-medium text-foreground"
                : "flex h-7 items-center rounded-full border border-hairline px-3 text-ui text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
            }
          >
            {labels[id]}
          </button>
        ))}
      </div>
    </>
  );
}
