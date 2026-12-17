"use client";

import * as React from "react";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  PanelLeftIcon,
  SigmaIcon,
} from "lucide-react";
import { WORKSPACE_SIDEBAR_ID } from "@/components/editor/desktop-islands";
import { QuickSwitchTabs } from "@/components/quick-switch-tabs";
import { TitleRecentPopover } from "@/components/title-recent-popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { isDesktop, isMacOS } from "@/lib/desktop/desktop-bridge";
import { AppLocale } from "@/lib/i18n";
import { useTranslations } from "@/lib/settings-store";
import { SheetDocument } from "@/types/sheets";

export interface LinearTopTabBarProps {
  readonly currentSheet: SheetDocument | null;
  readonly openTabs: ReadonlyArray<SheetDocument>;
  readonly recentSheets: ReadonlyArray<SheetDocument>;
  readonly totalSheetsCount: number;
  readonly locale: AppLocale;
  readonly isLeftOpen: boolean;
  readonly leftSidebarWidth: number;
  readonly canGoBack: boolean;
  readonly canGoForward: boolean;
  readonly onSelectSheet: (id: string) => void;
  readonly onCloseTab: (id: string) => void;
  readonly onOpenNewTab: () => void;
  readonly viewTab?: {
    readonly label: string;
    readonly icon: React.ReactNode;
    readonly isActive: boolean;
    readonly onSelect: () => void;
    readonly onClose: () => void;
  };
  readonly onOpenCommandSearch: () => void;
  readonly onRenameTitle: () => void;
  readonly onGoBack: () => void;
  readonly onGoForward: () => void;
  readonly onToggleLeftSidebar: () => void;
  /* Der Kopf der Ergebnisspalte steht in dieser Leiste, nicht in der Spalte:
     dort wuerde er 36 px aus der Zeilenliste nehmen und die Ergebnisse eine
     Zeile zu tief setzen. Breite = Spaltenbreite, damit die Beschriftung auf
     der Spaltenkante sitzt. */
  readonly resultsHeader?: {
    readonly label: string;
    readonly width: number;
  };
}

/* Ein Knopf des Kopfleisten-Clusters: 28er Ziel, 16er Symbol, gedaempft. */
const CLUSTER_BUTTON_CLASS =
  "flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground";

function ClusterIconButton(props: {
  readonly label: string;
  readonly shortkeys: string;
  readonly isDisabled?: boolean;
  readonly isExpanded?: boolean;
  readonly controlsId?: string;
  readonly onClick: () => void;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  /* aria-disabled statt disabled: ein deaktivierter Knopf soll seinen
     Tooltip behalten (Linear zeigt das Kuerszel auch ohne History). */
  const button = (
    <button
      type="button"
      aria-label={props.label}
      aria-disabled={props.isDisabled || undefined}
      aria-expanded={props.isExpanded}
      aria-controls={props.controlsId}
      onClick={props.isDisabled ? undefined : props.onClick}
      className={`${CLUSTER_BUTTON_CLASS}${
        props.isDisabled
          ? " opacity-40 hover:bg-transparent hover:text-muted-foreground"
          : ""
      }`}
    >
      {props.children}
    </button>
  );

  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent side="bottom">
        <span>{props.label}</span>
        <span className="text-muted-foreground">{props.shortkeys}</span>
      </TooltipContent>
    </Tooltip>
  );
}

/* Linears Kopfleiste: Seitenleiste bei x16, dann Zuletzt geoeffnet/Zurueck/
   Vorwaerts rechtsbuendig 12 px vor dem ersten Tab (gemessen an der laufenden
   App: 16, 88, 120, 152 bei 28x28). Kein Knopf ohne Funktion. */
export function LinearTopTabBar(
  props: LinearTopTabBarProps
): React.JSX.Element {
  const translations = useTranslations();
  /* Im Overlay-Titelfenster sitzen links die Fensterknoepfe; bei geschlossener
     Seitenleiste halten wir ihren Bereich frei, damit kein Tab darunter liegt. */
  const isDesktopMac = isDesktop() && isMacOS();
  const leftOffset = props.isLeftOpen
    ? props.leftSidebarWidth
    : isDesktopMac
      ? 72
      : 0;
  /* Dieselben Worte wie der Kopf des Popovers; es gibt (noch) keinen
     i18n-Schluessel fuer die Liste, also nutzen wir den vorhandenen Text. */
  const recentLabel =
    props.locale === "en" ? "Recent sheets" : "Kürzlich bearbeitet";

  const toggleButton = (
    <ClusterIconButton
      label={translations.shortcutSidebar}
      shortkeys="⌘/"
      isExpanded={props.isLeftOpen}
      controlsId={WORKSPACE_SIDEBAR_ID}
      onClick={props.onToggleLeftSidebar}
    >
      <PanelLeftIcon className="size-4" />
    </ClusterIconButton>
  );

  const navButtons = (
    <>
      {props.currentSheet !== null && (
        <TitleRecentPopover
          currentSheet={props.currentSheet}
          recentSheets={props.recentSheets}
          totalSheetsCount={props.totalSheetsCount}
          locale={props.locale}
          onSelectSheet={props.onSelectSheet}
          onOpenFullSearch={props.onOpenCommandSearch}
          onRenameTitle={props.onRenameTitle}
          showRename={false}
          trigger={
            <button
              type="button"
              title={recentLabel}
              aria-label={recentLabel}
              className={CLUSTER_BUTTON_CLASS}
            >
              <ClockIcon className="size-4" />
            </button>
          }
        />
      )}
      <ClusterIconButton
        label={translations.shortcutBack}
        shortkeys="⌘["
        isDisabled={!props.canGoBack}
        onClick={props.onGoBack}
      >
        <ChevronLeftIcon className="size-4" />
      </ClusterIconButton>
      <ClusterIconButton
        label={translations.shortcutForward}
        shortkeys="⌘]"
        isDisabled={!props.canGoForward}
        onClick={props.onGoForward}
      >
        <ChevronRightIcon className="size-4" />
      </ClusterIconButton>
    </>
  );

  return (
    <div
      data-tauri-drag-region=""
      className="flex h-(--height-tab-bar) w-full shrink-0 select-none items-center bg-shell-canvas pr-2 text-foreground"
    >
      {props.isLeftOpen ? (
        /* Der Cluster liegt ueber der Sidebar-Spalte; die Tabs beginnen
           direkt an ihrer Kante (x192). */
        <div
          className="flex h-full w-[var(--tab-left-w)] shrink-0 items-center"
          style={
            {
              "--tab-left-w": `${leftOffset}px`,
            } as React.CSSProperties
          }
        >
          <div className="ml-4 flex shrink-0 items-center">
            {toggleButton}
          </div>
          <div className="ml-auto mr-3 flex shrink-0 items-center gap-1">
            {navButtons}
          </div>
        </div>
      ) : (
        /* Ohne Sidebar bleibt kein Platz ueber ihr: der Toggle bleibt an
           derselben Stelle sichtbar (x12), die drei uebrigen ruecken nach
           und stehen im Fluss vor dem ersten Tab. */
        <div className="flex h-full shrink-0 items-center gap-1 pl-3 pr-3">
          {toggleButton}
          {navButtons}
        </div>
      )}

      {/* Der 8-px-Canvas neben der Karte gilt auch hier: der erste Tab
          beginnt an der Kartenkante (x 200), nicht an der Sidebar-Kante. */}
      <div className="flex min-w-0 flex-1 items-center overflow-hidden pl-2">
        <QuickSwitchTabs
          tabs={props.openTabs}
          activeSheetId={props.currentSheet?.id ?? null}
          onSelectTab={props.onSelectSheet}
          onCloseTab={props.onCloseTab}
          onOpenNewTab={props.onOpenNewTab}
          viewTab={props.viewTab}
        />
      </div>

      {props.resultsHeader !== undefined && props.resultsHeader.width > 0 ? (
        <div
          className="flex h-full w-[var(--results-header-w)] shrink-0 items-center gap-1.5 pl-2 text-muted-foreground"
          style={
            {
              "--results-header-w": `${props.resultsHeader.width}px`,
            } as React.CSSProperties
          }
        >
          <SigmaIcon aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate text-ui font-medium">
            {props.resultsHeader.label}
          </span>
        </div>
      ) : null}
    </div>
  );
}
