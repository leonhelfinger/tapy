"use client";

import * as React from "react";
import {
  SheetActionsDropdown,
  SheetMenuActions,
  resolveFolderDisplayName,
} from "@/components/sidebar/sheet-actions-dropdown";
import { toggleFavoriteForSelection } from "@/components/my-sheets/selection-actions";
import {
  createDateFormatter,
  formatRelativeDate,
} from "@/components/my-sheets/my-sheets-date";
import { MySheetsEmptyState } from "@/components/my-sheets/my-sheets-empty-state";
import { MySheetsListHeader } from "@/components/my-sheets/my-sheets-list-header";
import { MySheetsRow } from "@/components/my-sheets/my-sheets-row";
import { MySheetsSelectionBar } from "@/components/my-sheets/my-sheets-selection-bar";
import { MySheetsToolbar } from "@/components/my-sheets/my-sheets-toolbar";
import { useMySheetsKeys } from "@/components/my-sheets/use-my-sheets-keys";
import { useMySheetsTagActions } from "@/components/my-sheets/use-my-sheets-tag-actions";
import {
  selectRange,
  selectionState,
  toggleFilterSelection,
  toggleSelection,
} from "@/components/my-sheets/selection";
import { MySheetsFilter } from "@/hooks/use-shell-view";
import { AppLocale, TranslationDictionary } from "@/lib/i18n";
import { DEFAULT_FOLDER_ID, SheetDocument, SheetFolder, SheetTag } from "@/types/sheets";
import { selectSheetTags } from "@/components/my-sheets/tag-style";

/* „Zuletzt“ ist Linears Liste der letzten zehn Aenderungen, nicht ein
   eigenes Zeitfenster — dieselbe Ordnung, nur gekuerzt. */
const RECENT_LIMIT = 10;

export interface MySheetsViewProps {
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly tags: ReadonlyArray<SheetTag>;
  readonly locale: AppLocale;
  readonly translations: TranslationDictionary;
  readonly sheetActions: SheetMenuActions;
  readonly selected: ReadonlySet<string>;
  readonly onSelectionChange: (next: ReadonlySet<string>) => void;
  readonly filter: MySheetsFilter;
  readonly onFilterChange: (filter: MySheetsFilter) => void;
  readonly onSelectSheet: (sheetId: string) => void;
  readonly onRequestRename: (sheet: SheetDocument) => void;
  readonly onDeleteSheet: (sheetId: string) => void;
  readonly onMoveSheetToFolder: (sheetId: string, folderId: string) => void;
  readonly onSetSheetTags: (
    sheetIds: ReadonlyArray<string>,
    tagId: string,
    enabled: boolean
  ) => void;
  readonly onCreateTag: (tag: SheetTag) => string;
  readonly onCreateSheet: () => void;
}

/* Linears „My issues“ als Full-View: Titelzeile, drei Filter, 44er-Zeilen mit
   Checkbox, Sheet-Zeichen, Ordner-Chip und Datum. Mehrfachauswahl ueber
   Checkbox, Shift und Cmd; die Bulk-Aktionen liegen in der Leiste unten. */
export function MySheetsView(props: MySheetsViewProps): React.JSX.Element {
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null);
  const anchorRef = React.useRef<string | null>(null);
  const { translations, locale, selected, filter } = props;
  const tagActions = useMySheetsTagActions(
    props.sheets,
    selected,
    props.onSetSheetTags,
    props.onCreateTag
  );

  const visibleSheets = React.useMemo(() => {
    const sorted = [...props.sheets].sort(
      (a, b) => Number(b.updatedAt) - Number(a.updatedAt)
    );
    if (filter === "favorites") {
      return sorted.filter((sheet) => sheet.isFavorite === true);
    }
    if (filter === "recent") {
      return sorted.slice(0, RECENT_LIMIT);
    }
    return sorted;
  }, [props.sheets, filter]);

  const visibleIds = React.useMemo(
    () => visibleSheets.map((sheet) => sheet.id),
    [visibleSheets]
  );

  const clearSelection = React.useCallback(() => {
    props.onSelectionChange(new Set());
    anchorRef.current = null;
  }, [props]);

  useMySheetsKeys(
    visibleIds,
    () => {
      props.onSelectionChange(new Set(visibleIds));
      anchorRef.current = null;
    },
    clearSelection
  );

  const handleToggle = (sheetId: string, event: React.MouseEvent): void => {
    const next = event.shiftKey
      ? selectRange(visibleIds, anchorRef.current, sheetId)
      : toggleSelection(selected, sheetId);
    props.onSelectionChange(next);
    anchorRef.current = sheetId;
  };

  const handleRangeSelect = (sheetId: string): void => {
    props.onSelectionChange(
      selectRange(visibleIds, anchorRef.current, sheetId)
    );
    anchorRef.current = sheetId;
  };

  const handleBulk = (action: (sheetId: string) => void): void => {
    for (const sheetId of selected) action(sheetId);
    clearSelection();
  };

  const handleFavorite = (): void => {
    toggleFavoriteForSelection(
      props.sheets,
      selected,
      props.sheetActions.onToggleFavorite
    );
    clearSelection();
  };

  const folderOf = (sheet: SheetDocument): SheetFolder | undefined =>
    props.folders.find(
      (entry) => entry.id === (sheet.folderId ?? DEFAULT_FOLDER_ID)
    );

  const dateFormatter = React.useMemo(() => createDateFormatter(locale), [locale]);
  const headerState = selectionState(selected, visibleIds);

  const handleToggleAll = (): void => {
    props.onSelectionChange(toggleFilterSelection(selected, visibleIds));
    anchorRef.current = null;
  };

  return (
    <div className="relative flex h-full w-full min-w-0 flex-1 flex-col overflow-hidden bg-transparent">
      <MySheetsToolbar
        filter={filter}
        onFilterChange={(next) => {
          props.onFilterChange(next);
          clearSelection();
        }}
        onCreateSheet={props.onCreateSheet}
        translations={translations}
      />

      {visibleSheets.length > 0 ? (
        <MySheetsListHeader
          state={headerState}
          label={translations.mySheetsSelectAll}
          onToggle={handleToggleAll}
        />
      ) : null}

      <div
        className="min-h-0 flex-1 overflow-y-auto pb-16 pl-4 pr-4"
        onClick={(event) => {
          if (event.target === event.currentTarget) clearSelection();
        }}
      >
        {visibleSheets.length === 0 ? (
          <MySheetsEmptyState filter={filter} translations={translations} />
        ) : (
          visibleSheets.map((sheet) => {
            const folder = folderOf(sheet);
            return (
              <MySheetsRow
                key={sheet.id}
                sheet={sheet}
                folderName={
                  folder ? resolveFolderDisplayName(folder, translations) : null
                }
                tags={selectSheetTags(props.tags, sheet)}
                dateLabel={formatRelativeDate(
                  sheet.updatedAt,
                  dateFormatter,
                  translations
                )}
                isSelected={selected.has(sheet.id)}
                selectLabel={translations.mySheetsSelectSheet}
                onOpen={() => props.onSelectSheet(sheet.id)}
                onToggleSelect={(event) => handleToggle(sheet.id, event)}
                onSelectWithRange={() => handleRangeSelect(sheet.id)}
                onOpenMenu={() => setOpenMenuId(sheet.id)}
                menu={
                  <SheetActionsDropdown
                    sheet={sheet}
                    folders={props.folders}
                    isActive={false}
                    locale={locale}
                    translations={translations}
                    sheetActions={props.sheetActions}
                    onSelectSheet={props.onSelectSheet}
                    onRequestRename={props.onRequestRename}
                    onDeleteSheet={props.onDeleteSheet}
                    onMoveSheetToFolder={props.onMoveSheetToFolder}
                    isOpen={openMenuId === sheet.id}
                    onOpenChange={(open) =>
                      setOpenMenuId(open ? sheet.id : null)
                    }
                    triggerElement={
                      <button
                        type="button"
                        aria-label={`${sheet.title} – ${translations.sheetActions}`}
                        className="flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-surface-hover"
                      />
                    }
                  />
                }
              />
            );
          })
        )}
      </div>

      {selected.size > 0 ? (
        <MySheetsSelectionBar
          count={selected.size}
          folders={props.folders}
          tags={props.tags}
          selectedTagIds={tagActions.sharedTagIds}
          translations={translations}
          onMove={(folderId) =>
            handleBulk((sheetId) => props.onMoveSheetToFolder(sheetId, folderId))
          }
          onToggleTag={tagActions.onToggleTag}
          onCreateTag={tagActions.onCreateTag}
          onFavorite={handleFavorite}
          onDelete={() => handleBulk((sheetId) => props.onDeleteSheet(sheetId))}
          onClear={clearSelection}
        />
      ) : null}
    </div>
  );
}
