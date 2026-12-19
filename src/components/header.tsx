"use client";

import * as React from "react";
import { PanelRightIcon, Share2Icon } from "lucide-react";
import {
  CollaboratorsAvatarGroup,
  CopyLinkButton,
  EditedTimestampButton,
  FavoriteStarButton,
} from "@/components/header-primitives";
import { SheetActionsMenu } from "@/components/sheet-actions-menu";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useSheetSharing } from "@/lib/auth/share-store";
import { accountsEnabled } from "@/lib/features";
import { TranslationDictionary } from "@/lib/i18n";
import { useTranslations } from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import { SheetDocument, SheetFolder } from "@/types/sheets";

export {
  CollaboratorsAvatarGroup,
  EditedTimestampButton,
  CopyLinkButton,
  FavoriteStarButton,
};

export interface HeaderRightActionsProps {
  readonly sheet: SheetDocument;
  readonly folders?: ReadonlyArray<SheetFolder>;
  readonly translations?: TranslationDictionary;
  readonly isRightOpen?: boolean;
  readonly onToggleRightSidebar?: () => void;
  readonly onOpenShare: () => void;
  readonly onOpenHistory: () => void;
  readonly onToggleFavorite: () => void;
  readonly onToggleLock: () => void;
  readonly onToggleOffline: () => void;
  readonly onDuplicate: () => void;
  readonly onMoveToFolder: (folderId: string) => void;
  readonly onDeleteSheet: () => void;
  readonly onCopyContent?: () => void;
  readonly onOpenHelp?: () => void;
  readonly onOpenSettings?: () => void;
  readonly onOpenProfileSettings?: () => void;
  readonly onOpenAuth?: () => void;
  readonly onOpenNotifications?: () => void;
}

export function HeaderRightActions(
  props: HeaderRightActionsProps
): React.JSX.Element {
  const { sheet, folders = [] } = props;
  const translations = useTranslations();
  const { collaborators } = useSheetSharing(sheet.id);

  const otherCollaborators = collaborators.filter((c) => !c.isOwner);

  const handleCopyContent = (): void => {
    void navigator.clipboard.writeText(sheet.content).then(() => {
      showToast(translations.headerContentCopied);
    });
  };

  const handleCopyLink = (): void => {
    if (!accountsEnabled) return;
    const url = `https://app.gettapy.com/app/?sheet=${sheet.id}`;
    void navigator.clipboard.writeText(url).then(() => {
      showToast(translations.commandSearchLinkCopied);
    });
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <EditedTimestampButton
        updatedAt={sheet.updatedAt}
        onClick={props.onOpenHistory}
      />
      {accountsEnabled && otherCollaborators.length > 0 && (
        <CollaboratorsAvatarGroup
          collaborators={otherCollaborators}
          onOpenShare={props.onOpenShare}
        />
      )}
      {accountsEnabled && (
        <Button
          size="sm"
          onClick={props.onOpenShare}
          className="h-8 gap-1.5 px-2.5 text-ui font-medium"
        >
          <Share2Icon className="size-3.5" />
          <span>{translations.headerShare}</span>
        </Button>
      )}
      {accountsEnabled && <CopyLinkButton sheetId={sheet.id} />}
      <FavoriteStarButton
        isFavorite={Boolean(sheet.isFavorite)}
        onToggle={props.onToggleFavorite}
      />
      <SheetActionsMenu
        sheet={sheet}
        folders={folders}
        onCopyLink={handleCopyLink}
        onCopyContent={handleCopyContent}
        onDuplicate={props.onDuplicate}
        onMoveToFolder={props.onMoveToFolder}
        onOpenHistory={props.onOpenHistory}
        onToggleOffline={props.onToggleOffline}
        onToggleLock={props.onToggleLock}
        onDelete={props.onDeleteSheet}
      />
      {props.onToggleRightSidebar && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={props.onToggleRightSidebar}
                aria-label={
                  props.isRightOpen
                    ? translations.headerCollapseResults
                    : translations.headerExpandResults
                }
                className={cn(
                  "size-7 transition-colors",
                  props.isRightOpen
                    ? "text-foreground bg-muted/60"
                    : "text-muted-foreground"
                )}
              >
                <PanelRightIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="bottom">
            {props.isRightOpen
              ? translations.headerCollapseResultsFull
              : translations.headerExpandResults}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
