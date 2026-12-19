"use client";

import * as React from "react";
import { FileTextIcon } from "lucide-react";
import { SidebarWorkspaceHeader } from "@/components/sidebar/sidebar-brand";
import { NotebookSidebarIndicator } from "@/components/notebook/notebook-sidebar-indicator";
import { useTranslations } from "@/lib/settings-store";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";

export interface AppSidebarProps {
  readonly isMySheetsActive: boolean;
  readonly onOpenMySheets: () => void;
  readonly onOpenComposer: () => void;
  readonly onOpenCommandSearch: () => void;
  readonly onOpenSettings: () => void;
}

/* Linears linke Leiste in der kleinsten Form, die „Meine Sheets" braucht:
   Markenzeile oben, darunter genau eine Zeile. Die Sheet- und Ordnerlisten
   sind in die Ansicht gewandert — in der Sidebar gaebe es sonst zwei Wege
   zum selben Sheet, und die Ordner sind dort ein Etikett, kein Baum. */
export function AppSidebar(props: AppSidebarProps): React.JSX.Element {
  const translations = useTranslations();

  return (
    <Sidebar
      collapsible="none"
      className="h-full w-full flex flex-col border-none bg-transparent text-foreground select-none"
    >
      <SidebarHeader data-tauri-drag-region="" className="px-3 py-0">
        <SidebarWorkspaceHeader
          translations={translations}
          onOpenSettings={props.onOpenSettings}
          onOpenCommandSearch={props.onOpenCommandSearch}
          onOpenComposer={props.onOpenComposer}
        />
      </SidebarHeader>

      <NotebookSidebarIndicator onOpenSettings={props.onOpenSettings} />

      <SidebarContent className="flex-1 overflow-hidden p-0">
        <nav aria-label={translations.mySheets} className="px-3 pt-1">
          <button
            type="button"
            onClick={props.onOpenMySheets}
            aria-current={props.isMySheetsActive ? "page" : undefined}
            className={
              props.isMySheetsActive
                ? "flex h-7 w-full items-center gap-2 rounded-md bg-surface-selected px-2 text-ui font-medium text-foreground"
                : "flex h-7 w-full items-center gap-2 rounded-md px-2 text-ui text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
            }
          >
            <FileTextIcon className="size-4 shrink-0" />
            <span className="truncate">{translations.mySheets}</span>
          </button>
        </nav>
      </SidebarContent>
    </Sidebar>
  );
}
