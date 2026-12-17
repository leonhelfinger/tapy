"use client";

import * as React from "react";
import {
  CollaboratorListRow,
  getShareStrings,
  InviteCollaboratorForm,
  LinkAccessSection,
  RoleSelectControl,
  ShareUiStrings,
} from "@/components/share/collaborator-sections";
import { QuickExportBar } from "@/components/share/share-export-bar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { EvaluatedLine } from "@/engine";
import { useSheetSharing } from "@/lib/auth/share-store";
import { accountsEnabled } from "@/lib/features";
import { useSettings } from "@/lib/settings-store";
import { SheetDocument } from "@/types/sheets";

export {
  CollaboratorListRow,
  getShareStrings,
  InviteCollaboratorForm,
  LinkAccessSection,
  QuickExportBar,
  RoleSelectControl,
};
export type { ShareUiStrings };

export interface ShareModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly sheet: SheetDocument;
  readonly evaluatedLines: ReadonlyArray<EvaluatedLine>;
  readonly formattedTotal: string;
}

export function ShareModal(props: ShareModalProps): React.JSX.Element | null {
  const settings = useSettings();
  const strings = getShareStrings(settings.language === "en");
  const { collaborators, linkSettings, shareUrl } = useSheetSharing(
    props.sheet.id
  );

  // 1.0 is local-only: no sharing UI at all.
  if (!accountsEnabled) return null;

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{strings.modalTitle}</DialogTitle>
          <DialogDescription>{strings.modalSubtitle}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <InviteCollaboratorForm sheetId={props.sheet.id} strings={strings} />
          <div className="flex max-h-40 flex-col gap-1 overflow-y-auto pr-1">
            {collaborators.map((collab) => (
              <CollaboratorListRow
                key={collab.id}
                collaborator={collab}
                strings={strings}
              />
            ))}
          </div>
          <Separator />
          <LinkAccessSection
            sheetId={props.sheet.id}
            accessScope={linkSettings.accessScope}
            linkRole={linkSettings.linkRole}
            shareUrl={shareUrl}
            strings={strings}
          />
          <Separator />
          <QuickExportBar
            sheet={props.sheet}
            evaluatedLines={props.evaluatedLines}
            formattedTotal={props.formattedTotal}
            strings={strings}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
