"use client";

import * as React from "react";
import { RotateCcwIcon, Trash2Icon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AppLocale, TranslationDictionary } from "@/lib/i18n";
import { formatRelativeTimestamp } from "@/lib/sheet-utils";
import { SheetDocument } from "@/types/sheets";

export function PermanentDeleteDialog(props: {
  readonly sheet: SheetDocument | null;
  readonly translations: TranslationDictionary;
  readonly onClose: () => void;
  readonly onConfirm: (id: string) => void;
}): React.JSX.Element {
  const { sheet, translations, onClose, onConfirm } = props;
  const handleConfirm = () => {
    if (sheet) onConfirm(sheet.id);
    onClose();
  };
  return (
    <AlertDialog
      open={sheet !== null}
      onOpenChange={(open) => !open && onClose()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translations.confirmPermanentDeleteTitle}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {translations.confirmPermanentDeleteDescription}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>
            {translations.cancel}
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={handleConfirm}>
            {translations.deletePermanently}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function TrashedItemRow(props: {
  readonly sheet: SheetDocument;
  readonly locale: AppLocale;
  readonly translations: TranslationDictionary;
  readonly onRestore: (id: string) => void;
  readonly onRequestDelete: (sheet: SheetDocument) => void;
}): React.JSX.Element {
  const { sheet, locale, translations, onRestore, onRequestDelete } = props;
  const time = sheet.deletedAt ?? sheet.updatedAt;
  return (
    <div className="flex items-center justify-between gap-2 rounded-md p-2 text-ui hover:bg-surface-hover">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-foreground">
          {sheet.title}
        </span>
        <span suppressHydrationWarning className="text-muted-foreground">
          {formatRelativeTimestamp(time, locale)}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => onRestore(sheet.id)}
          aria-label={translations.restoreSheet}
        >
          <RotateCcwIcon className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => onRequestDelete(sheet)}
          aria-label={translations.deletePermanently}
        >
          <Trash2Icon className="size-3.5 text-destructive" />
        </Button>
      </div>
    </div>
  );
}

export function TrashModal(props: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly trashedSheets: ReadonlyArray<SheetDocument>;
  readonly locale: AppLocale;
  readonly translations: TranslationDictionary;
  readonly onRestore: (id: string) => void;
  readonly onRequestDelete: (sheet: SheetDocument) => void;
}): React.JSX.Element {
  const {
    open,
    onOpenChange,
    trashedSheets,
    locale,
    translations,
    onRestore,
    onRequestDelete,
  } = props;
  const isEn = locale === "en";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Trash2Icon className="size-4 text-destructive" />
            <DialogTitle>{translations.trashFolderTitle}</DialogTitle>
          </div>
          <DialogDescription>
            {isEn
              ? "Items in trash can be restored or permanently removed."
              : "Gelöschte Sheets können wiederhergestellt werden."}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-72">
          {trashedSheets.length === 0 ? (
            <p className="py-6 text-center text-ui text-muted-foreground">
              {translations.trashEmptyHint}
            </p>
          ) : (
            <div className="flex flex-col gap-1 pr-2">
              {trashedSheets.map((sheet) => (
                <TrashedItemRow
                  key={sheet.id}
                  sheet={sheet}
                  locale={locale}
                  translations={translations}
                  onRestore={onRestore}
                  onRequestDelete={onRequestDelete}
                />
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
