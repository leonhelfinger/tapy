"use client";

import * as React from "react";
import { NotepadEditor } from "@/components/editor";
import {
  DesktopLeftSidebarIsland,
  DesktopRightResultsIsland,
} from "@/components/editor/desktop-islands";
import { useSheetHistoryNavigation } from "@/components/editor/navigation-history";
import {
  FloatingTotalWidget,
  getResultsColorClass,
} from "@/components/editor/results-column";
import { LinearTopTabBar } from "@/components/editor/top-tab-bar";
import { useWorkspaceResizer } from "@/components/editor/use-workspace-resizer";
import { WorkspaceInteractionState } from "@/components/editor/workspace-interactions";
import { SheetSkeleton } from "@/components/sheet-skeleton";
import { EvaluatedLine } from "@/engine";
import { getEditorMatrixAttributes } from "@/lib/editor-settings-helpers";
import { TranslationDictionary } from "@/lib/i18n";
import { TapySettings } from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import { SheetDocument } from "@/types/sheets";
import { EmptyWorkspaceSurface } from "@/components/editor/empty-workspace-surface";

export interface DesktopResizableWorkspaceProps {
  readonly sidebar?: React.ReactNode;
  readonly activeSheet: SheetDocument | null;
  readonly sheets: ReadonlyArray<SheetDocument>;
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
  /** Der leere „New tab"-Zustand: ein Tab ohne Sheet, mittig die drei Wege. */
  /* „Meine Sheets" steht als Tab in der Leiste und als Flaeche statt des
     Editors; beide „+" oeffnen das Erstellen-Fenster. */
  readonly viewTab?: {
    readonly label: string;
    readonly icon: React.ReactNode;
    readonly isActive: boolean;
    readonly onSelect: () => void;
    readonly onClose: () => void;
  };
  readonly isMySheetsOpen?: boolean;
  readonly mySheets?: React.ReactNode;
}

export function DesktopResizableWorkspace(
  props: DesktopResizableWorkspaceProps
): React.JSX.Element {
  const {
    leftWidth,
    rightWidth,
    isLeftOpen,
    isRightOpen,
    isDragging,
    setLeftWidth,
    setRightWidth,
    handleLeftResizeStart,
    handleRightResizeStart,
    toggleLeftSidebar,
  } = useWorkspaceResizer();

  const isMounted = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [isInitialLoading, setIsInitialLoading] = React.useState<boolean>(true);
  const [isTabTransitioning, setIsTabTransitioning] =
    React.useState<boolean>(false);
  const activeSheet = props.activeSheet;
  const prevSheetIdRef = React.useRef(activeSheet?.id ?? null);

  React.useEffect(() => {
    const timer = setTimeout(() => setIsInitialLoading(false), 200);
    return () => clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    const activeId = activeSheet?.id ?? null;
    if (prevSheetIdRef.current !== activeId) {
      prevSheetIdRef.current = activeId;
      setIsTabTransitioning(true);
      const timer = setTimeout(() => setIsTabTransitioning(false), 150);
      return () => clearTimeout(timer);
    }
  }, [activeSheet?.id]);

  const { canGoBack, canGoForward, goBack, goForward } =
    useSheetHistoryNavigation(activeSheet?.id ?? null, props.onSelectSheet);

  const resultsColorId = props.settings.syntaxColors?.results ?? "blue";
  const resultsColorClass = getResultsColorClass(resultsColorId);
  const matrixAttributes = getEditorMatrixAttributes(props.settings);

  return (
    <div className="flex h-full w-full flex-col min-w-0 overflow-hidden bg-transparent text-foreground select-none">
      <LinearTopTabBar
        currentSheet={activeSheet}
        openTabs={props.openTabSheets}
        recentSheets={props.recentSheets}
        totalSheetsCount={props.sheets.length}
        locale={props.settings.language}
        isLeftOpen={isLeftOpen}
        leftSidebarWidth={leftWidth}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onSelectSheet={props.onSelectSheet}
        onCloseTab={props.onCloseTab}
        onOpenNewTab={props.onOpenNewTab}
        onOpenCommandSearch={props.onOpenFullSearch}
        onRenameTitle={props.onRenameTitle}
        onGoBack={goBack}
        onGoForward={goForward}
        onToggleLeftSidebar={toggleLeftSidebar}
        resultsHeader={{
          label: props.translations.resultsAriaLabel,
          // Die Karte endet 8 px vor der Fensterkante; die Kopfleiste polstert
          // selbst 8, also ist die Spalte dort genau rightWidth breit.
          // Ohne aktives Sheet gibt es keinen Schalter zu zeigen (§6j).
          width:
            activeSheet === null
              ? 0
              : isRightOpen && !props.isMySheetsOpen
                ? rightWidth
                : 0,
        }}
        viewTab={props.viewTab}
      />

      <div className="flex min-h-0 w-full flex-1 select-none items-stretch overflow-hidden">
        {!isMounted || isInitialLoading ? (
          <SheetSkeleton isRightOpen={isRightOpen} />
        ) : (
          <div
            {...matrixAttributes}
            className={cn(
              "flex flex-1 min-h-0 w-full items-stretch overflow-hidden select-none transition-opacity duration-100 ease-out",
              isTabTransitioning && "opacity-75"
            )}
          >
            <DesktopLeftSidebarIsland
              isOpen={isLeftOpen}
              width={leftWidth}
              isDragging={isDragging}
              sidebar={props.sidebar}
              onResizeStart={handleLeftResizeStart}
              onSetWidth={setLeftWidth}
            />

            {/* Eine Karte: Editor und Ergebnisspalte liegen auf einer Flaeche,
                die Sidebar steht daneben auf dem Canvas. Wie bei Linear steht
                der Canvas 8 px breit links und rechts neben ihr. */}
            <div className="workspace-card mx-2 flex min-w-0 flex-1 items-stretch overflow-hidden bg-card">
              {props.isMySheetsOpen ? (
                <div className="flex min-w-0 flex-1 items-stretch">
                  {props.mySheets}
                </div>
              ) : activeSheet === null ? (
                <EmptyWorkspaceSurface
                  translations={props.translations}
                  onCreateSheet={props.onOpenNewTab}
                />
              ) : (
                <>
                  <main
                    className={cn(
                      "h-full flex-1 min-w-0 overflow-hidden bg-transparent flex flex-col relative",
                      !isDragging && "transition-[flex] duration-200 ease-out"
                    )}
                  >
                    <div className="flex h-full min-h-0 flex-1 overflow-hidden relative bg-card">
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

                      {!isRightOpen && props.settings.showFloatingTotal && (
                        <div className="absolute right-4 bottom-4 z-20 pointer-events-none flex justify-end">
                          <FloatingTotalWidget
                            formattedTotal={props.formattedTotal}
                            resultsColorClass={resultsColorClass}
                            translations={props.translations}
                            activeSheetId={activeSheet.id}
                          />
                        </div>
                      )}
                    </div>
                  </main>

                  <DesktopRightResultsIsland
                    isOpen={isRightOpen}
                    width={rightWidth}
                    isDragging={isDragging}
                    activeSheetId={activeSheet.id}
                    evaluatedLines={props.evaluatedLines}
                    formattedTotal={props.formattedTotal}
                    settings={props.settings}
                    translations={props.translations}
                    interactions={props.interactions}
                    onResizeStart={handleRightResizeStart}
                    onSetWidth={setRightWidth}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
