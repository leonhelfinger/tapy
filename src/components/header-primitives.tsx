"use client";

import * as React from "react";
import { ClockIcon, LinkIcon, StarIcon } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { showToast } from "@/components/ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SheetCollaborator } from "@/lib/auth/share-store";
import { formatRelativeTimestamp } from "@/lib/sheet-utils";
import { cn } from "@/lib/utils";
import { accountsEnabled } from "@/lib/features";

export function CollaboratorsAvatarGroup(props: {
  readonly collaborators: ReadonlyArray<SheetCollaborator>;
  readonly onOpenShare: () => void;
}): React.JSX.Element {
  const visible = props.collaborators.slice(0, 3);
  const extraCount = Math.max(0, props.collaborators.length - 3);
  return (
    <button
      type="button"
      onClick={props.onOpenShare}
      aria-label="Collaborators"
      className="flex items-center rounded-full "
    >
      <AvatarGroup>
        {visible.map((person) => (
          <Avatar key={person.id} size="sm">
            <AvatarFallback>{person.initials}</AvatarFallback>
          </Avatar>
        ))}
        {extraCount > 0 && <AvatarGroupCount>+{extraCount}</AvatarGroupCount>}
      </AvatarGroup>
    </button>
  );
}

export function EditedTimestampButton(props: {
  readonly updatedAt: number;
  readonly isEnglish: boolean;
  readonly onClick: () => void;
}): React.JSX.Element {
  const { updatedAt, isEnglish, onClick } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      className="hidden md:flex items-center gap-1.5 rounded-md px-2 py-1 text-meta text-muted-foreground hover:bg-surface-hover transition-colors cursor-pointer select-none"
      title={isEnglish ? "View history" : "Verlauf anzeigen"}
    >
      <ClockIcon className="size-3.5" />
      <span suppressHydrationWarning>
        {isEnglish ? "Edited " : "Bearbeitet "}
        {formatRelativeTimestamp(updatedAt, isEnglish ? "en" : "de")}
      </span>
    </button>
  );
}

export function CopyLinkButton(props: {
  readonly sheetId: string;
  readonly isEnglish: boolean;
}): React.JSX.Element | null {
  if (!accountsEnabled) return null;
  const { sheetId, isEnglish } = props;

  const handleCopyLink = (): void => {
    const url = `https://gettapy.com/app/?sheet=${sheetId}`;
    void navigator.clipboard.writeText(url).then(() => {
      showToast(
        isEnglish
          ? "Link copied to clipboard!"
          : "Link in die Zwischenablage kopiert!"
      );
    });
  };

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleCopyLink}
            aria-label={isEnglish ? "Copy link" : "Link kopieren"}
            className="size-7 rounded-md text-muted-foreground hover:bg-surface-hover transition-colors"
          >
            <LinkIcon className="size-4" />
          </Button>
        }
      />
      <TooltipContent side="bottom">
        {isEnglish ? "Copy link" : "Link kopieren"}
      </TooltipContent>
    </Tooltip>
  );
}

export function FavoriteStarButton(props: {
  readonly isFavorite: boolean;
  readonly isEnglish: boolean;
  readonly onToggle: () => void;
}): React.JSX.Element {
  const { isFavorite, isEnglish, onToggle } = props;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggle}
            aria-label={
              isFavorite
                ? isEnglish
                  ? "Remove from favorites"
                  : "Favorit entfernen"
                : isEnglish
                  ? "Add to favorites"
                  : "Zu Favoriten hinzufügen"
            }
            className="size-7 rounded-md text-muted-foreground hover:bg-surface-hover transition-colors"
          >
            <StarIcon
              className={cn(
                "size-4 transition-colors",
                isFavorite
                  ? "text-amber-500 fill-amber-500 dark:text-amber-400 dark:fill-amber-400"
                  : "text-muted-foreground"
              )}
            />
          </Button>
        }
      />
      <TooltipContent side="bottom">
        {isFavorite
          ? isEnglish
            ? "Remove from favorites"
            : "Aus Favoriten entfernen"
          : isEnglish
            ? "Add to favorites"
            : "Zu Favoriten hinzufügen"}
      </TooltipContent>
    </Tooltip>
  );
}
