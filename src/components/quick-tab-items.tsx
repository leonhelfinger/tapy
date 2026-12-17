"use client";

import * as React from "react";
import { FileTextIcon, XIcon } from "lucide-react";
import { SheetDocument } from "@/types/sheets";

interface TabFrameProps {
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly isActive: boolean;
  readonly canClose: boolean;
  readonly closeAriaLabel: string;
  readonly onClose?: () => void;
  readonly onSelect?: () => void;
}

/* Eine Tab-Flaeche. Der aktive Tab traegt `--tab-active`, der inaktive
   `--tab-inactive`; das Schliessen sitzt rechts und erscheint im Hover.
   Die drei Exporte darunter sind nur noch die Beschriftungen dafuer. */
function TabFrame(props: TabFrameProps): React.JSX.Element {
  const showClose = props.canClose && props.onClose !== undefined;
  return (
    <div
      role="tab"
      aria-selected={props.isActive}
      tabIndex={props.isActive ? 0 : -1}
      title={props.label}
      onClick={props.onSelect}
      className={
        props.isActive
          ? "quick-tab group/tab relative flex h-(--height-tab) w-(--tab-w) shrink-0 items-center gap-1.5 rounded-md bg-tab-active px-1 text-ui font-medium tracking-tight text-foreground select-none"
          : "quick-tab group/tab relative flex h-(--height-tab) w-(--tab-w) shrink-0 items-center gap-1.5 rounded-md bg-tab-inactive px-1 text-ui tracking-tight text-muted-foreground transition-colors select-none cursor-pointer hover:bg-tab-hover"
      }
    >
      <span className="tab-icon flex size-4 shrink-0 items-center justify-center text-muted-foreground">
        {props.icon}
      </span>
      <span className="tab-title min-w-0 flex-1 truncate">{props.label}</span>
      {showClose && (
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.stopPropagation();
            props.onClose?.();
          }}
          aria-label={`${props.label} – ${props.closeAriaLabel}`}
          className="tab-close flex items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity hover:bg-surface-hover group-hover/tab:opacity-100 focus-visible:opacity-100 cursor-pointer"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function ActiveTabItem(props: {
  readonly tab: SheetDocument;
  readonly canClose: boolean;
  readonly closeAriaLabel: string;
  readonly onClose: (id: string) => void;
}): React.JSX.Element {
  return (
    <TabFrame
      label={props.tab.title}
      icon={<FileTextIcon className="size-4" />}
      isActive={true}
      canClose={props.canClose}
      closeAriaLabel={props.closeAriaLabel}
      onClose={() => props.onClose(props.tab.id)}
    />
  );
}

export function InactiveTabItem(props: {
  readonly tab: SheetDocument;
  readonly canClose: boolean;
  readonly closeAriaLabel: string;
  readonly onClose: (id: string) => void;
  readonly onSelect: (id: string) => void;
}): React.JSX.Element {
  return (
    <TabFrame
      label={props.tab.title}
      icon={<FileTextIcon className="size-4" />}
      isActive={false}
      canClose={props.canClose}
      closeAriaLabel={props.closeAriaLabel}
      onClose={() => props.onClose(props.tab.id)}
      onSelect={() => props.onSelect(props.tab.id)}
    />
  );
}

export function ViewTabItem(props: {
  readonly label: string;
  readonly icon: React.ReactNode;
  readonly isActive: boolean;
  readonly closeAriaLabel: string;
  readonly onSelect: () => void;
  readonly onClose: () => void;
}): React.JSX.Element {
  return (
    <TabFrame
      label={props.label}
      icon={props.icon}
      isActive={props.isActive}
      canClose
      closeAriaLabel={props.closeAriaLabel}
      onClose={props.onClose}
      onSelect={props.onSelect}
    />
  );
}
