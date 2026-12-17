"use client";

import * as React from "react";
import { FileTextIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TranslationDictionary } from "@/lib/i18n";

/* Der Workspace darf leer sein: die Karte zeigt dann den ruhigen Zustand aus
   §6j (FileText, ein Satz, ein Weg heraus) statt Editor, Kopfzeile und Leiste.
   Kein Sheet wird im Hintergrund angelegt. */
export function EmptyWorkspaceSurface(props: {
  readonly translations: TranslationDictionary;
  readonly onCreateSheet: () => void;
}): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-1 flex-col items-center justify-center bg-card px-6 text-center">
      <FileTextIcon className="size-5 text-muted-foreground" />
      <p className="mt-9 text-[15px] leading-5 font-[510] text-muted-foreground">
        {props.translations.mySheetsEmpty}
      </p>
      <Button
        variant="ghost"
        onClick={props.onCreateSheet}
        className="mt-3 h-7 rounded-md px-2 text-ui text-muted-foreground"
      >
        <PlusIcon className="size-4" />
        {props.translations.newSheet}
      </Button>
    </div>
  );
}
