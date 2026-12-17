"use client";

import * as React from "react";
import { CheckIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { TranslationDictionary } from "@/lib/i18n";
import { createSheetId } from "@/lib/sheet-utils";
import { cn } from "@/lib/utils";
import {
  nextTagColor,
  SheetTag,
  SheetTagColor,
  TAG_COLOR_IDS,
} from "@/types/sheets";

export interface SheetComposerTagMenuProps {
  readonly tags: ReadonlyArray<SheetTag>;
  readonly selectedTagIds: ReadonlyArray<string>;
  readonly translations: TranslationDictionary;
  readonly onToggleTag: (tagId: string) => void;
  readonly onCreateTag: (tag: SheetTag) => void;
  readonly onClose: () => void;
}

function colorLabel(
  translations: TranslationDictionary,
  color: SheetTagColor
): string {
  switch (color) {
    case "red":
      return translations.tagColorRed;
    case "orange":
      return translations.tagColorOrange;
    case "yellow":
      return translations.tagColorYellow;
    case "green":
      return translations.tagColorGreen;
    case "teal":
      return translations.tagColorTeal;
    case "blue":
      return translations.tagColorBlue;
    case "purple":
      return translations.tagColorPurple;
    case "pink":
      return translations.tagColorPink;
  }
}

/* Das Menue hinter „+ Tag": vorhandene Tags als 32er-Zeilen mit Punkt und
   Haekchen, unten „Neuer Tag…". Die Anlage klappt im Menue auf — Name,
   acht Punkte, „Anlegen" — und schliesst es nach dem Anlegen (§6k). */
export function SheetComposerTagMenu(
  props: SheetComposerTagMenuProps
): React.JSX.Element {
  const translations = props.translations;
  const [isAdding, setIsAdding] = React.useState<boolean>(false);
  const [draftName, setDraftName] = React.useState<string>("");
  const [draftColor, setDraftColor] = React.useState<SheetTagColor>(() =>
    nextTagColor(props.tags)
  );

  const submit = (): void => {
    const name = draftName.trim().slice(0, 24);
    if (!name) return;
    const existing = props.tags.find(
      (tag) => tag.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
    );
    props.onCreateTag(
      existing ?? { id: createSheetId(), name, color: draftColor }
    );
    props.onClose();
  };

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-0.5">
        {props.tags.map((tag) => {
          const isSelected = props.selectedTagIds.includes(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => props.onToggleTag(tag.id)}
              className="flex h-8 w-full items-center gap-2 rounded-sm px-2 text-left text-ui text-foreground transition-colors hover:bg-surface-hover"
            >
              <span
                className="tag-dot size-2 shrink-0 rounded-full"
                data-tag-color={tag.color}
              />
              <span className="min-w-0 flex-1 truncate">{tag.name}</span>
              {isSelected ? (
                <CheckIcon className="size-4 shrink-0 text-muted-foreground" />
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setIsAdding((current) => !current)}
          aria-expanded={isAdding}
          className={cn(
            "flex h-8 w-full items-center rounded-sm px-2 text-left text-ui text-foreground transition-colors hover:bg-surface-hover",
            isAdding && "bg-surface-hover"
          )}
        >
          {translations.tagNew}
        </button>
      </div>
      {isAdding ? (
        <div className="mt-1 flex flex-col gap-2 border-t border-hairline-overlay px-2 pt-2 pb-1">
          <Input
            autoFocus
            value={draftName}
            maxLength={24}
            placeholder={translations.tagNamePlaceholder}
            onChange={(event) => setDraftName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
            className="h-7 text-ui"
          />
          <div
            role="group"
            aria-label={translations.tagsLabel}
            className="flex items-center gap-1.5"
          >
            {TAG_COLOR_IDS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={colorLabel(translations, color)}
                aria-pressed={draftColor === color}
                data-tag-color={color}
                onClick={() => setDraftColor(color)}
                className={cn(
                  "tag-dot size-3.5 rounded-full",
                  draftColor === color && "ring-1 ring-foreground ring-offset-2"
                )}
              />
            ))}
          </div>
          <button
            type="button"
            disabled={draftName.trim().length === 0}
            onClick={submit}
            className="flex h-7 items-center justify-center rounded-sm bg-primary px-2 text-ui font-medium text-primary-foreground transition-opacity disabled:opacity-40"
          >
            {translations.tagCreate}
          </button>
        </div>
      ) : null}
    </div>
  );
}
