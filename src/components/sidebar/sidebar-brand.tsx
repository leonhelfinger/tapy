"use client";

import * as React from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  LogOutIcon,
  PanelsTopLeftIcon,
  SearchIcon,
  SettingsIcon,
  SquarePenIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { signOutUser } from "@/lib/auth/auth-oauth";
import { useAuth } from "@/lib/auth/auth-store";
import { TranslationDictionary } from "@/lib/i18n";

export interface SidebarWorkspaceHeaderProps {
  readonly translations: TranslationDictionary;
  readonly onOpenSettings: () => void;
  readonly onOpenCommandSearch: () => void;
  /** Oeffnet das Erstellen-Fenster (Titel, Beschreibung, Ordner). */
  readonly onOpenComposer: () => void;
}

/* Kopf der Seitenleiste in Linears Form: 44 hohe Zeile, Identitaet links,
   zwei 28er Knoepfe rechts (Suche, „+"). Das runde „+" oeffnet das
   Erstellen-Fenster; der neue Ordner ist dort ein Eintrag der Ordnerwahl.
   Der Markenknopf oeffnet das Arbeitsbereich-Menue (Einstellungen,
   Tastaturkuerzel, Abmelden) wie Linears Workspace-Menue; ein Wechsler
   existiert nicht, und die Sheet-Liste klappt der Sektionskopf ein. */
const HINT_CLASS = "ml-auto text-meta text-muted-foreground";
export function SidebarWorkspaceHeader(
  props: SidebarWorkspaceHeaderProps
): React.JSX.Element {
  const { isAuthenticated } = useAuth();
  const searchLabel = `${props.translations.shortcutPalette} (⌘K)`;
  const composerLabel = props.translations.newSheet;

  return (
    <div className="flex h-11 w-full items-center select-none">
      {/* Linear: Workspace-Knopf 28 hoch, Avatar 20 bei x 17 (12 Rand + 5).
          Bei 192 Sidebar-Breite reicht der Platz fuer 76; rechts stehen nur
          noch zwei 28er (Suche auf 120, „+" auf 152). Das Label haelt
          30 px, damit "Tapy" nicht zu "T..." wird. */}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              className="relative flex h-7 w-[76px] min-w-0 shrink-0 items-center gap-1 rounded-md px-[5px] text-start transition-colors hover:bg-surface-hover cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/favicon.svg"
                alt=""
                aria-hidden="true"
                className="size-5 shrink-0 rounded-sm"
              />
              <span className="min-w-[30px] truncate text-ui font-medium text-foreground">
                Tapy
              </span>
              <ChevronDownIcon className="absolute right-[1px] top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            </button>
          }
        />
        <DropdownMenuContent side="bottom" align="start" className="w-[222px]">
          <DropdownMenuItem onClick={() => props.onOpenSettings()}>
            <SettingsIcon className="size-4" />
            {props.translations.settingsTooltip}
            <span className={HINT_CLASS}>⌘,</span>
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className="h-8">
              <PanelsTopLeftIcon className="size-4" />
              {props.translations.changeWorkspace}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              <DropdownMenuItem disabled>
                <CheckIcon className="size-4" />
                Tapy
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {/* 1.0 liefert ohne Konten aus: die Zeile steht sichtbar, aber
              deaktiviert, statt beim Klick nichts zu tun. */}
          <DropdownMenuItem
            aria-disabled={!isAuthenticated}
            onClick={() => {
              if (isAuthenticated) void signOutUser();
            }}
            className={isAuthenticated ? undefined : "opacity-50"}
          >
            <LogOutIcon className="size-4" />
            {props.translations.accountSignOut}
            {isAuthenticated ? null : (
              <span className={HINT_CLASS}>{props.translations.accountOnly}</span>
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <div className="ml-auto flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => props.onOpenCommandSearch()}
                aria-label={searchLabel}
                aria-keyshortcuts="Meta+K"
                className="size-7 rounded-md text-muted-foreground hover:bg-surface-hover"
              >
                <SearchIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="bottom">{searchLabel}</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => props.onOpenComposer()}
                aria-label={composerLabel}
                className="size-7 rounded-full bg-surface-composer text-foreground hover:bg-surface-composer-hover"
              >
                <SquarePenIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="bottom">{composerLabel}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
