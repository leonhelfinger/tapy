"use client";

import * as React from "react";
import { Selection } from "@/components/my-sheets/selection";
import {
  sharedTagIds,
  toggleTagForSelection,
} from "@/components/my-sheets/selection-actions";
import { SheetDocument, SheetTag } from "@/types/sheets";

export interface MySheetsTagActions {
  readonly sharedTagIds: ReadonlyArray<string>;
  readonly onToggleTag: (tagId: string) => void;
  readonly onCreateTag: (tag: SheetTag) => void;
}

/* Die Auswahl bleibt nach dem Setzen stehen: mehrere Tags nacheinander sind
   der Normalfall, und zum Entfernen klickt man den Eintrag erneut an. */
export function useMySheetsTagActions(
  sheets: ReadonlyArray<SheetDocument>,
  selected: Selection,
  onSetSheetTags: (
    sheetIds: ReadonlyArray<string>,
    tagId: string,
    enabled: boolean
  ) => void,
  persistNewTag: (tag: SheetTag) => string
): MySheetsTagActions {
  const shared = React.useMemo(
    () => sharedTagIds(sheets, selected),
    [sheets, selected]
  );
  const onToggleTag = React.useCallback(
    (tagId: string): void => {
      const { enabled, sheetIds } = toggleTagForSelection(
        sheets,
        selected,
        tagId
      );
      onSetSheetTags(sheetIds, tagId, enabled);
    },
    [onSetSheetTags, selected, sheets]
  );
  const onCreateTag = React.useCallback(
    (tag: SheetTag): void => {
      onSetSheetTags([...selected], persistNewTag(tag), true);
    },
    [onSetSheetTags, persistNewTag, selected]
  );
  return { sharedTagIds: shared, onToggleTag, onCreateTag };
}
