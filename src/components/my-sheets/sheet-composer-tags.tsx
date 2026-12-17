"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTranslations } from "@/lib/settings-store";
import type { SheetTag } from "@/types/sheets";
import { SheetComposerTagMenu } from "./sheet-composer-tag-menu";
import { SheetTagChip } from "./sheet-tag-chip";

export interface SheetComposerTagsProps {
  readonly tags: ReadonlyArray<SheetTag>;
  readonly selectedTagIds: ReadonlyArray<string>;
  readonly onToggleTag: (tagId: string) => void;
  readonly onCreateTag: (tag: SheetTag) => void;
}

/* Die Tags-Zeile im Formular (§6k): gewaehlte Chips, danach „+ Tag". Das
   Menue ist 222 breit mit 32er-Zeilen; das Fenster bleibt 742 x 258. */
export function SheetComposerTags(
  props: SheetComposerTagsProps
): React.JSX.Element {
  const translations = useTranslations();
  const [isOpen, setIsOpen] = React.useState<boolean>(false);
  const selectedTags = props.tags.filter((tag) =>
    props.selectedTagIds.includes(tag.id)
  );

  return (
    <div className="flex h-7 items-center gap-1.5">
      {selectedTags.map((tag) => (
        <SheetTagChip key={tag.id} tag={tag} />
      ))}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger
          type="button"
          className="flex h-7 items-center gap-1 rounded-md px-2 text-ui text-foreground transition-colors hover:bg-surface-hover"
        >
          <PlusIcon className="size-4" />
          {translations.tagAdd}
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-[222px] gap-0 rounded-lg p-1"
        >
          <SheetComposerTagMenu
            tags={props.tags}
            selectedTagIds={props.selectedTagIds}
            translations={translations}
            onToggleTag={props.onToggleTag}
            onCreateTag={props.onCreateTag}
            onClose={() => setIsOpen(false)}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
