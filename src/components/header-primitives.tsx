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
import { useSettings, useTranslations } from "@/lib/settings-store";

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
  readonly onClick: () => void;
}): React.JSX.Element {
  const { updatedAt, onClick } = props;
  const translations = useTranslations();
  const settings = useSettings();
  const timeText = formatRelativeTimestamp(updatedAt, settings.language);
  return (
    <button
      type="button"
      onClick={onClick}
      className="hidden md:flex items-center gap-1.5 rounded-md px-2 py-1 text-meta text-muted-foreground hover:bg-surface-hover transition-colors cursor-pointer select-none"
      title={translations.headerViewHistory}
    >
      <ClockIcon className="size-3.5" />
      <span suppressHydrationWarning>
        {translations.headerEdited.replace("{time}", timeText)}
      </span>
    </button>
  );
}

export function CopyLinkButton(props: {
  readonly sheetId: string;
}): React.JSX.Element | null {
  const translations = useTranslations();
  if (!accountsEnabled) return null;
  const { sheetId } = props;

  const handleCopyLink = (): void => {
    const url = `https://app.gettapy.com/app/?sheet=${sheetId}`;
    void navigator.clipboard.writeText(url).then(() => {
      showToast(translations.commandSearchLinkCopied);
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
            aria-label={translations.commandSearchCopyLink}
            className="size-7 rounded-md text-muted-foreground hover:bg-surface-hover transition-colors"
          >
            <LinkIcon className="size-4" />
          </Button>
        }
      />
      <TooltipContent side="bottom">
        {translations.commandSearchCopyLink}
      </TooltipContent>
    </Tooltip>
  );
}

export function FavoriteStarButton(props: {
  readonly isFavorite: boolean;
  readonly onToggle: () => void;
}): React.JSX.Element {
  const { isFavorite, onToggle } = props;
  const translations = useTranslations();
  const favoriteLabel = isFavorite
    ? translations.headerFavoriteRemove
    : translations.headerFavoriteAdd;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggle}
            aria-label={favoriteLabel}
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
      <TooltipContent side="bottom">{favoriteLabel}</TooltipContent>
    </Tooltip>
  );
}
