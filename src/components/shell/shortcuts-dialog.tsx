"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TranslationKeyOrPath } from "@/lib/i18n";
import { useT, useTranslations } from "@/lib/settings-store";

export interface ShortcutsDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

interface ShortcutRow {
  readonly keys: string;
  readonly actionPath: TranslationKeyOrPath;
}

/* Nur Kuerzel, die wirklich im Code haengen (`src/hooks/use-page-shortcuts.ts`):
   ⌘K Palette, ⌘, Einstellungen, ⌘N neues Sheet, ⌘/ Seitenleiste,
   ⌘B Ergebnisspalte, ⌘[ / ⌘] zurueck und vorwaerts im Sheet-Verlauf.
   Esc schliesst Dialoge ueber die Dialog-Primitive. */
export const SHORTCUT_ROWS: ReadonlyArray<ShortcutRow> = [
  { keys: "⌘K", actionPath: "shortcutPalette" },
  { keys: "⌘,", actionPath: "settingsTooltip" },
  { keys: "⌘N", actionPath: "newSheet" },
  { keys: "⌘/", actionPath: "shortcutSidebar" },
  { keys: "⌘B", actionPath: "resultsAriaLabel" },
  { keys: "⌘[", actionPath: "shortcutBack" },
  { keys: "⌘]", actionPath: "shortcutForward" },
  { keys: "Esc", actionPath: "close" },
];

const KEY_CLASS =
  "shrink-0 rounded-sm border border-hairline bg-chip-surface px-1.5 py-0.5 font-mono text-meta text-muted-foreground";

export function ShortcutsDialog(
  props: ShortcutsDialogProps
): React.JSX.Element {
  const translations = useTranslations();
  const t = useT();

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-[min(420px,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle>{translations.appMenuShortcuts}</DialogTitle>
        </DialogHeader>
        <ul className="flex flex-col">
          {SHORTCUT_ROWS.map((row) => (
            <li
              key={row.keys}
              className="flex h-(--height-sidebar-row) items-center justify-between gap-3 text-ui"
            >
              <span className="truncate text-foreground">
                {t(row.actionPath)}
              </span>
              <kbd className={KEY_CLASS}>{row.keys}</kbd>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
