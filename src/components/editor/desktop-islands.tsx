"use client";

import * as React from "react";
import { ResultsOutputColumn } from "@/components/editor/results-column";
import { WorkspaceInteractionState } from "@/components/editor/workspace-interactions";
import { EvaluatedLine } from "@/engine";
import { TranslationDictionary } from "@/lib/i18n";
import { TapySettings } from "@/lib/settings-store";
import { cn } from "@/lib/utils";

interface WorkspaceResizeSeparatorProps {
  readonly ariaLabel: string;
  readonly overlaps?: boolean;
  /** Traegt die Linie selbst. `false` an der Sidebar-Kante: dort trennt der Ton. */
  readonly line?: boolean;
  readonly valueNow: number;
  readonly valueMin: number;
  readonly valueMax: number;
  readonly onMouseDown: (event: React.MouseEvent<HTMLDivElement>) => void;
  readonly onResetWidth: () => void;
  readonly onStepDelta: (deltaPx: number) => void;
}

/* Ein Geraetepixel Trennlinie, auf der man ziehen kann. Die Linie selbst
   belegt keine Breite, die Griff-Flaeche liegt als Pseudo-Element daneben —
   so bleibt zwischen den Bereichen genau eine Haarlinie statt eines Spalts. */
function WorkspaceResizeSeparator(
  props: WorkspaceResizeSeparatorProps
): React.JSX.Element {
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={props.ariaLabel}
      aria-valuenow={Math.round(props.valueNow)}
      aria-valuemin={props.valueMin}
      aria-valuemax={props.valueMax}
      title={props.ariaLabel}
      onMouseDown={props.onMouseDown}
      onDoubleClick={props.onResetWidth}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          props.onStepDelta(-16);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          props.onStepDelta(16);
        }
      }}
      className={cn(
        "relative z-20 w-px shrink-0 cursor-col-resize select-none transition-colors hover:bg-hairline-strong active:bg-hairline-overlay focus-visible:bg-linear-accent before:absolute before:-inset-x-1 before:inset-y-0 before:content-['']",
        props.line === false ? "bg-transparent" : "bg-hairline",
        props.overlaps && "-ml-px"
      )}
    />
  );
}

/* Die Kopfleiste nennt die Sidebar per aria-controls; beide Seiten nutzen
   dieselbe Id aus diesem Modul. */
export const WORKSPACE_SIDEBAR_ID = "tapy-workspace-sidebar";

export interface DesktopLeftSidebarIslandProps {
  readonly isOpen: boolean;
  readonly width: number;
  readonly isDragging: boolean;
  readonly isEnglish: boolean;
  readonly sidebar?: React.ReactNode;
  readonly onResizeStart: (event: React.MouseEvent<HTMLDivElement>) => void;
  readonly onSetWidth: (nextWidth: number) => void;
}

export function DesktopLeftSidebarIsland(
  props: DesktopLeftSidebarIslandProps
): React.JSX.Element {
  return (
    <>
      <aside
        id={WORKSPACE_SIDEBAR_ID}
        style={
          {
            "--left-sidebar-w": props.isOpen ? `${props.width}px` : "0px",
          } as React.CSSProperties
        }
        className={cn(
          "h-full overflow-hidden bg-sidebar flex flex-col shrink-0 relative select-none w-[var(--left-sidebar-w)] min-w-[var(--left-sidebar-w)]",
          props.isOpen ? "opacity-100" : "opacity-0 pointer-events-none",
          !props.isDragging &&
            "transition-[width,opacity] duration-200 ease-out"
        )}
      >
        <div
          style={
            {
              "--left-inner-w": `${props.width}px`,
            } as React.CSSProperties
          }
          className="h-full overflow-hidden flex flex-col w-[var(--left-inner-w)]"
        >
          {props.sidebar}
        </div>
      </aside>

      {props.isOpen && (
        <WorkspaceResizeSeparator
          ariaLabel={
            props.isEnglish
              ? "Drag to resize sidebar"
              : "Ziehen zum Anpassen der Seitenleiste"
          }
          overlaps
          line={false}
          valueNow={props.width}
          valueMin={180}
          valueMax={480}
          onMouseDown={props.onResizeStart}
          onResetWidth={() => props.onSetWidth(192)}
          onStepDelta={(delta) =>
            props.onSetWidth(Math.min(480, Math.max(180, props.width + delta)))
          }
        />
      )}
    </>
  );
}

export interface DesktopRightResultsIslandProps {
  readonly isOpen: boolean;
  readonly width: number;
  readonly isDragging: boolean;
  readonly isEnglish: boolean;
  readonly activeSheetId: string;
  readonly evaluatedLines: ReadonlyArray<EvaluatedLine>;
  readonly formattedTotal: string;
  readonly settings: TapySettings;
  readonly translations: TranslationDictionary;
  readonly interactions: WorkspaceInteractionState;
  readonly onResizeStart: (event: React.MouseEvent<HTMLDivElement>) => void;
  readonly onSetWidth: (nextWidth: number) => void;
}

export function DesktopRightResultsIsland(
  props: DesktopRightResultsIslandProps
): React.JSX.Element {
  return (
    <>
      {props.isOpen && (
        <WorkspaceResizeSeparator
          ariaLabel={
            props.isEnglish
              ? "Drag to resize results"
              : "Ziehen zum Anpassen der Ergebnisspalte"
          }
          valueNow={props.width}
          valueMin={180}
          valueMax={480}
          onMouseDown={props.onResizeStart}
          onResetWidth={() => props.onSetWidth(250)}
          onStepDelta={(delta) =>
            props.onSetWidth(Math.min(480, Math.max(180, props.width - delta)))
          }
        />
      )}

      <aside
        id={WORKSPACE_SIDEBAR_ID}
        style={
          {
            "--right-sidebar-w": props.isOpen ? `${props.width}px` : "0px",
          } as React.CSSProperties
        }
        className={cn(
          "h-full overflow-hidden flex flex-col shrink-0 relative select-none bg-card w-[var(--right-sidebar-w)] min-w-[var(--right-sidebar-w)]",
          props.isOpen ? "opacity-100" : "opacity-0 pointer-events-none",
          !props.isDragging &&
            "transition-[width,opacity] duration-200 ease-out"
        )}
      >
        <div
          style={
            {
              "--right-inner-w": `${props.width}px`,
            } as React.CSSProperties
          }
          className="h-full overflow-hidden flex flex-col bg-transparent w-[var(--right-inner-w)]"
        >
          <div className="flex-1 min-h-0 overflow-hidden relative bg-transparent">
            <ResultsOutputColumn
              hasHeader={false}
              showHeader={false}
              evaluatedLines={props.evaluatedLines}
              formattedTotal={props.formattedTotal}
              copiedLineIndex={props.interactions.copiedLineIndex}
              settings={props.settings}
              translations={props.translations}
              activeSheetId={props.activeSheetId}
              resultsRef={props.interactions.resultsRef}
              onScroll={props.interactions.syncFromResults}
              onTriggerAction={props.interactions.handleAnswerAction}
            />
          </div>
        </div>
      </aside>
    </>
  );
}
