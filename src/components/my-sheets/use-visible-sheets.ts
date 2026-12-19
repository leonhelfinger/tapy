"use client";

import * as React from "react";
import { MySheetsFilter } from "@/hooks/use-shell-view";
import { sortSheetsByPreference } from "@/lib/editor-settings-helpers";
import { AppLocale } from "@/lib/i18n";
import { useSettings } from "@/lib/settings-store";
import type { SheetDocument } from "@/types/sheets";

/* „Zuletzt“ ist Linears Liste der letzten zehn Aenderungen, nicht ein
   eigenes Zeitfenster — dieselbe Ordnung, nur gekuerzt. */
export const RECENT_LIMIT = 10;

export function useVisibleSheets(
  sheets: ReadonlyArray<SheetDocument>,
  filter: MySheetsFilter,
  locale: AppLocale
): SheetDocument[] {
  const settings = useSettings();
  return React.useMemo(() => {
    const sorted = sortSheetsByPreference(
      sheets,
      settings.sortSheetsBy,
      locale
    );
    if (filter === "favorites") {
      return sorted.filter((sheet) => sheet.isFavorite === true);
    }
    if (filter === "recent") {
      return sorted.slice(0, RECENT_LIMIT);
    }
    return sorted;
  }, [sheets, filter, settings.sortSheetsBy, locale]);
}
