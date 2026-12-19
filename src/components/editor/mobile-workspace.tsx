"use client";

import * as React from "react";
import { NotepadEditor } from "@/components/editor";
import { WorkspaceTopBar } from "@/components/editor/editor-header";
import {
  FloatingTotalWidget,
  getResultsColorClass,
} from "@/components/editor/floating-total-widget";
import { ResultsOutputColumn } from "@/components/editor/results-column";
import { WorkspaceInteractionState } from "@/components/editor/workspace-interactions";
import { SidebarInset } from "@/components/ui/sidebar";
import { EvaluatedLine } from "@/engine";
import { getEditorMatrixAttributes } from "@/lib/editor-settings-helpers";
import { EmptyWorkspaceSurface } from "@/components/editor/empty-workspace-surface";
import { TranslationDictionary } from "@/lib/i18n";
import { TapySettings } from "@/lib/settings-store";
import { SheetDocument, SheetFolder } from "@/types/sheets";

export interface MobileWorkspaceProps {
  readonly sidebar?: React.ReactNode;
  readonly activeSheet: SheetDocument | null;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly openTabSheets: ReadonlyArray<SheetDocument>;
  readonly recentSheets: ReadonlyArray<SheetDocument>;
  readonly content: string;
  readonly settings: TapySettings;
  readonly translations: TranslationDictionary;
  readonly evaluatedLines: ReadonlyArray<EvaluatedLine>;
  readonly formattedTotal: string;
  readonly interactions: WorkspaceInteractionState;
  readonly onSelectSheet: (id: string) => void;
  readonly onCloseTab: (id: string) => void;
  readonly onOpenNewTab: () => void;
  readonly onRenameTitle: () => void;
  readonly onOpenFullSearch: () => void;
  readonly onOpenShare: () => void;
  readonly onOpenHistory: () => void;
  readonly onToggleFavorite: () => void;
  readonly onToggleLock: () => void;
  readonly onToggleOffline: () => void;
  readonly onDuplicateSheet: () => void;
  readonly onMoveSheetToFolder: (folderId: string) => void;
  readonly onDeleteSheet: () => void;
  readonly isMySheetsOpen?: boolean;
  readonly mySheets?: React.ReactNode;
}

export function MobileWorkspace(
  props: MobileWorkspaceProps
): React.JSX.Element {
  const matrixAttributes = getEditorMatrixAttributes(props.settings);
  const activeSheet = props.activeSheet;

  return (
    <SidebarInset className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-transparent text-foreground p-2 gap-2 select-none">
      {props.sidebar}
      <div className="overflow-hidden rounded-md bg-white dark:bg-[#121316] border border-hairline dark: shrink-0">
        <WorkspaceTopBar
          currentSheet={activeSheet}
          recentSheets={props.recentSheets}
          openTabs={props.openTabSheets}
          totalSheetsCount={props.sheets.length}
          folders={props.folders}
          locale={props.settings.language}
          translations={props.translations}
          onSelectSheet={props.onSelectSheet}
          onCloseTab={props.onCloseTab}
          onOpenNewTab={props.onOpenNewTab}
          onRenameTitle={props.onRenameTitle}
          onOpenFullSearch={props.onOpenFullSearch}
          onOpenShare={props.onOpenShare}
          onOpenHistory={props.onOpenHistory}
          onToggleFavorite={props.onToggleFavorite}
          onToggleLock={props.onToggleLock}
          onToggleOffline={props.onToggleOffline}
          onDuplicateSheet={props.onDuplicateSheet}
          onMoveSheetToFolder={props.onMoveSheetToFolder}
          onDeleteSheet={props.onDeleteSheet}
        />
      </div>
      <div
        {...matrixAttributes}
        className="relative flex flex-1 min-h-0 overflow-hidden rounded-md bg-white dark:bg-[#121316] border border-hairline dark:"
      >
        {props.isMySheetsOpen ? (
          <div className="flex min-h-0 w-full flex-1 items-stretch">
            {props.mySheets}
          </div>
        ) : activeSheet === null ? (
          <EmptyWorkspaceSurface
            translations={props.translations}
            onCreateSheet={props.onOpenNewTab}
          />
        ) : (
          <>
            <div className="flex h-full min-h-0 w-[65%] min-w-0 flex-1 overflow-hidden">
              <NotepadEditor
                content={props.content}
                lineCount={props.evaluatedLines.length}
                activeLineIndex={props.interactions.activeLineIndex}
                settings={props.settings}
                readOnly={Boolean(activeSheet.isLocked)}
                placeholder={props.translations.editorPlaceholder}
                ariaLabel={props.translations.editorAriaLabel}
                textareaRef={props.interactions.textareaRef}
                gutterRef={props.interactions.gutterRef}
                backdropRef={props.interactions.backdropRef}
                onScroll={props.interactions.syncFromEditor}
                onChangeContent={props.interactions.handleTextChange}
                onUpdateCursor={props.interactions.handleCursorUpdate}
                onKeyDown={props.interactions.handleKeyDown}
              />
            </div>
            <div className="relative flex h-full min-h-0 w-[35%] min-w-0 shrink-0 flex-col overflow-hidden border-s border-hairline bg-transparent">
              <ResultsOutputColumn
                hasHeader={true}
                hideFloatingTotal={true}
                evaluatedLines={props.evaluatedLines}
                formattedTotal={props.formattedTotal}
                copiedLineIndex={props.interactions.copiedLineIndex}
                settings={props.settings}
                translations={props.translations}
                activeSheetId={activeSheet.id}
                resultsRef={props.interactions.resultsRef}
                onScroll={props.interactions.syncFromResults}
                onTriggerAction={props.interactions.handleAnswerAction}
              />
            </div>
            {props.settings.showFloatingTotal && (
              <div className="absolute right-3 bottom-3 z-20 pointer-events-none flex justify-end max-w-[calc(100%-1.5rem)]">
                <FloatingTotalWidget
                  formattedTotal={props.formattedTotal}
                  resultsColorClass={getResultsColorClass(
                    props.settings.syntaxColors?.results ?? "blue"
                  )}
                  translations={props.translations}
                  activeSheetId={activeSheet.id}
                />
              </div>
            )}
          </>
        )}
      </div>
    </SidebarInset>
  );
}
