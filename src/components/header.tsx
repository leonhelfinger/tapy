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
import { useSettings } from "@/lib/settings-store";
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
  const settings = useSettings();
  const { collaborators } = useSheetSharing(sheet.id);
  const isEnglish = settings.language === "en";

  const otherCollaborators = collaborators.filter((c) => !c.isOwner);

  const handleCopyContent = (): void => {
    void navigator.clipboard.writeText(sheet.content).then(() => {
      showToast(
        isEnglish
          ? "Content copied to clipboard!"
          : "Inhalt in die Zwischenablage kopiert!"
      );
    });
  };

  const handleCopyLink = (): void => {
    if (!accountsEnabled) return;
    const url = `https://gettapy.com/app/?sheet=${sheet.id}`;
    void navigator.clipboard.writeText(url).then(() => {
      showToast(
        isEnglish
          ? "Link copied to clipboard!"
          : "Link in die Zwischenablage kopiert!"
      );
    });
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <EditedTimestampButton
        updatedAt={sheet.updatedAt}
        isEnglish={isEnglish}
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
          <span>{isEnglish ? "Share" : "Teilen"}</span>
        </Button>
      )}
      {accountsEnabled && (
        <CopyLinkButton sheetId={sheet.id} isEnglish={isEnglish} />
      )}
      <FavoriteStarButton
        isFavorite={Boolean(sheet.isFavorite)}
        isEnglish={isEnglish}
        onToggle={props.onToggleFavorite}
      />
      <SheetActionsMenu
        sheet={sheet}
        folders={folders}
        isEnglish={isEnglish}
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
                    ? isEnglish
                      ? "Collapse results column"
                      : "Ergebnisspalte einklappen"
                    : isEnglish
                      ? "Expand results column"
                      : "Ergebnisspalte ausklappen"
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
              ? isEnglish
                ? "Collapse results (full width)"
                : "Ergebnisspalte einklappen (Vollbild)"
              : isEnglish
                ? "Expand results"
                : "Ergebnisspalte einblenden"}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
