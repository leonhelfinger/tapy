"use client";

import * as React from "react";
import { FolderIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslations } from "@/lib/settings-store";
import { resolveFolderDisplayName } from "@/components/sidebar/sheet-actions-dropdown";
import type { SheetFolder } from "@/types/sheets";

/* Der Sentinel im Ordner-Select: „Neuer Ordner“ ist kein Ordner, sondern der
   Eingang in die Ordner-Anlage. */
const NEW_FOLDER_VALUE = "__new-folder__";

export interface SheetComposerFolderFieldProps {
  readonly folders: ReadonlyArray<SheetFolder>;
  readonly value: string;
  readonly onChange: (folderId: string) => void;
  readonly onCreateFolder: (name: string) => void;
}

export function SheetComposerFolderField(
  props: SheetComposerFolderFieldProps
): React.JSX.Element {
  const translations = useTranslations();
  const [isNewFolder, setIsNewFolder] = React.useState<boolean>(false);
  const [newFolderName, setNewFolderName] = React.useState<string>("");

  /* Nach dem Anlegen hat der neue Ordner eine Id, die wir vorher nicht
     kennen — das Feld zieht nach, sobald er in der Liste auftaucht. */
  const requestedFolderRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    const requested = requestedFolderRef.current;
    if (!requested) return;
    const created = props.folders.find((folder) => folder.name === requested);
    if (created) {
      requestedFolderRef.current = null;
      props.onChange(created.id);
    }
  }, [props]);

  const handleCreateFolder = (): void => {
    const name = newFolderName.trim();
    if (!name) return;
    requestedFolderRef.current = name;
    props.onCreateFolder(name);
    setIsNewFolder(false);
    setNewFolderName("");
  };

  const folderItems = React.useMemo(() => {
    const items: Record<string, string> = {};
    for (const folder of props.folders) {
      items[folder.id] = resolveFolderDisplayName(folder, translations);
    }
    items[NEW_FOLDER_VALUE] = translations.newFolder;
    return items;
  }, [props.folders, translations]);

  const activeFolder = props.folders.find(
    (folder) => folder.id === props.value
  );
  const activeFolderName = activeFolder
    ? resolveFolderDisplayName(activeFolder, translations)
    : translations.emptyFolderHint;

  if (isNewFolder) {
    return (
      <>
        <Input
          autoFocus
          value={newFolderName}
          onChange={(event) => setNewFolderName(event.target.value)}
          placeholder={translations.folderNamePlaceholder}
          aria-label={translations.folderNamePlaceholder}
          className="h-7 w-40"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleCreateFolder}
          disabled={newFolderName.trim().length === 0}
        >
          <PlusIcon className="size-3.5" />
          {translations.createFolderConfirm}
        </Button>
      </>
    );
  }

  return (
    <Select
      items={folderItems}
      value={props.value}
      onValueChange={(value) => {
        if (value === NEW_FOLDER_VALUE) {
          setIsNewFolder(true);
          return;
        }
        if (value) props.onChange(value);
      }}
    >
      <SelectTrigger
        className="h-7 w-auto gap-1.5 rounded-md border-0 bg-chip-surface px-2 text-ui text-muted-foreground data-[size=default]:h-7 data-[size=sm]:h-7"
        aria-label={translations.moveToFolder}
      >
        <FolderIcon className="size-4" />
        <span className="truncate">{activeFolderName}</span>
        <SelectValue className="sr-only" />
      </SelectTrigger>
      <SelectContent className="w-[222px]">
        {props.folders.map((folder) => (
          <SelectItem key={folder.id} value={folder.id} className="h-8">
            {resolveFolderDisplayName(folder, translations)}
          </SelectItem>
        ))}
        <SelectItem value={NEW_FOLDER_VALUE} className="h-8">
          {translations.newFolder}
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
