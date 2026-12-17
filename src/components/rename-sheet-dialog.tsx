"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { TranslationDictionary } from "@/lib/i18n";
import { useTranslations } from "@/lib/settings-store";
import { SheetDocument } from "@/types/sheets";

export interface RenameSheetDialogProps {
  readonly sheet: SheetDocument | null;
  readonly onClose: () => void;
  readonly onConfirmRename: (sheetId: string, nextTitle: string) => void;
}

interface RenameSheetFormProps {
  readonly sheet: SheetDocument;
  readonly translations: TranslationDictionary;
  readonly onClose: () => void;
  readonly onConfirmRename: (sheetId: string, nextTitle: string) => void;
}

function RenameSheetForm(props: RenameSheetFormProps): React.JSX.Element {
  const [draftTitle, setDraftTitle] = React.useState<string>(props.sheet.title);
  const isBlank = draftTitle.trim().length === 0;
  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isBlank) return;
    props.onConfirmRename(props.sheet.id, draftTitle);
    props.onClose();
  };
  return (
    <form onSubmit={handleFormSubmit} className="flex flex-col gap-4">
      <Input
        value={draftTitle}
        onChange={(event) => setDraftTitle(event.target.value)}
        placeholder={props.translations.renameTitle}
        aria-label={props.translations.renameTitle}
        autoFocus
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={props.onClose}>
          {props.translations.cancel}
        </Button>
        <Button type="submit" disabled={isBlank}>
          {props.translations.save}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RenameSheetDialog(
  props: RenameSheetDialogProps
): React.JSX.Element {
  const translations = useTranslations();
  const handleOpenChange = (nextOpen: boolean): void => {
    if (!nextOpen) props.onClose();
  };
  return (
    <Dialog open={props.sheet !== null} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{translations.renameTitle}</DialogTitle>
          <DialogDescription>
            {translations.renameDescription}
          </DialogDescription>
        </DialogHeader>
        {props.sheet !== null && (
          <RenameSheetForm
            key={props.sheet.id}
            sheet={props.sheet}
            translations={translations}
            onClose={props.onClose}
            onConfirmRename={props.onConfirmRename}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
