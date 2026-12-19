"use client";

import * as React from "react";
import Image from "next/image";
import { ChevronRightIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SheetComposerFolderField } from "@/components/my-sheets/sheet-composer-folder";
import { SheetComposerTags } from "@/components/my-sheets/sheet-composer-tags";
import { useTranslations } from "@/lib/settings-store";
import { SheetFolder, SheetTag } from "@/types/sheets";

export interface SheetComposerValues {
  readonly title: string;
  readonly description: string;
  readonly folderId: string;
  readonly tagIds: ReadonlyArray<string>;
  /* Tags, die erst in diesem Fenster entstanden sind. */
  readonly newTags: ReadonlyArray<SheetTag>;
}

export interface SheetComposerDialogProps {
  readonly isOpen: boolean;
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly tags: ReadonlyArray<SheetTag>;
  readonly defaultFolderId: string;
  readonly onClose: () => void;
  readonly onCreateSheet: (values: SheetComposerValues) => void;
  readonly onCreateFolder: (name: string) => void;
}

/* Linears Anlege-Fenster: 742 × 258, Oberkante 172, Radius 10, Flaeche
   `#1A1A1A`. Kein Titel-Block, keine Statuszeile — nur Titel, Beschreibung,
   Tags, Ordner und die Fusszeile. */
export function SheetComposerDialog(
  props: SheetComposerDialogProps
): React.JSX.Element {
  const translations = useTranslations();
  const [title, setTitle] = React.useState<string>("");
  const [description, setDescription] = React.useState<string>("");
  const [folderId, setFolderId] = React.useState<string>(props.defaultFolderId);
  const [newTags, setNewTags] = React.useState<ReadonlyArray<SheetTag>>([]);
  const [selectedTagIds, setSelectedTagIds] = React.useState<
    ReadonlyArray<string>
  >([]);
  const [isCreateMore, setIsCreateMore] = React.useState<boolean>(false);

  const availableTags = React.useMemo(
    () => [...props.tags, ...newTags],
    [props.tags, newTags]
  );

  const handleToggleTag = (tagId: string): void => {
    setSelectedTagIds((current) => {
      if (current.includes(tagId)) {
        return current.filter((id) => id !== tagId);
      }
      return [...current, tagId];
    });
  };

  const handleCreateTag = (tag: SheetTag): void => {
    setNewTags((current) =>
      current.some((entry) => entry.id === tag.id) ? current : [...current, tag]
    );
    setSelectedTagIds((current) => {
      if (current.includes(tag.id)) return current;
      return [...current, tag.id];
    });
  };

  const resetFields = (): void => {
    setTitle("");
    setDescription("");
    setNewTags([]);
    setSelectedTagIds([]);
  };

  const submit = (): void => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;
    props.onCreateSheet({
      title: trimmedTitle,
      description,
      folderId,
      tagIds: selectedTagIds,
      newTags,
    });
    resetFields();
    if (!isCreateMore) props.onClose();
  };

  return (
    <Dialog
      open={props.isOpen}
      onOpenChange={(open) => !open && props.onClose()}
    >
      <DialogContent
        showCloseButton={false}
        className="top-4 h-auto max-h-[calc(100svh-2rem)] w-[min(742px,calc(100vw-2rem))] max-w-none translate-x-[-50%] translate-y-0 gap-0 overflow-y-auto rounded-[10px] border border-hairline bg-overlay-form p-0 sm:top-(--composer-top) sm:h-(--height-composer) sm:overflow-hidden"
      >
        <DialogHeader className="flex h-11 shrink-0 flex-row items-center gap-1 pl-4 pr-2">
          <DialogTitle className="sr-only">
            {translations.sheetComposerTitle}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {translations.sheetComposerTitle}
          </DialogDescription>
          <span className="flex size-4 items-center justify-center rounded-sm">
            <Image src="/favicon.svg" alt="" width={16} height={16} />
          </span>
          <span className="text-ui text-muted-foreground">Tapy</span>
          <ChevronRightIcon className="size-3 text-muted-foreground" />
          <span className="text-ui text-muted-foreground">
            {translations.sheetComposerTitle}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={props.onClose}
            aria-label={translations.close}
            className="ml-auto"
          >
            <XIcon className="size-4" />
          </Button>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col px-4 pt-2">
          <Input
            autoFocus
            data-composer-field=""
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submit();
              }
            }}
            placeholder={translations.sheetTitlePlaceholder}
            aria-label={translations.sheetTitlePlaceholder}
            className="h-8 border-none bg-transparent px-0 text-[24px] leading-8 font-medium tracking-tight text-foreground shadow-none placeholder:text-muted-foreground/70 focus-visible:ring-0 focus-visible:outline-none"
          />
          <Textarea
            data-composer-field=""
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={translations.sheetDescriptionPlaceholder}
            aria-label={translations.sheetDescriptionPlaceholder}
            rows={2}
            className="min-h-9 resize-none border-none bg-transparent px-0 text-ui shadow-none focus-visible:ring-0 focus-visible:outline-none dark:bg-transparent"
          />

          <div className="mt-auto flex flex-col gap-2 pb-2">
            <div className="flex items-center gap-2">
              <SheetComposerFolderField
                folders={props.folders}
                value={folderId}
                onChange={setFolderId}
                onCreateFolder={props.onCreateFolder}
              />
            </div>
            <SheetComposerTags
              tags={availableTags}
              selectedTagIds={selectedTagIds}
              onToggleTag={handleToggleTag}
              onCreateTag={handleCreateTag}
            />
          </div>
        </div>

        <div className="flex h-12 shrink-0 items-center justify-end gap-4 border-t border-hairline px-4">
          <label className="flex items-center gap-2 text-meta text-muted-foreground">
            <Switch
              size="sm"
              checked={isCreateMore}
              onCheckedChange={setIsCreateMore}
              aria-label={translations.sheetComposerCreateMore}
            />
            {translations.sheetComposerCreateMore}
          </label>
          <Button
            type="button"
            onClick={submit}
            disabled={title.trim().length === 0}
            className="h-7 w-[92px] rounded-full bg-primary text-ui text-primary-foreground hover:bg-primary/90 disabled:bg-primary/40 disabled:opacity-100"
          >
            {translations.sheetComposerSubmit}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
