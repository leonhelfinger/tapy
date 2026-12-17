"use client";

import * as React from "react";
import { Trash2Icon, UserPlusIcon } from "lucide-react";
import {
  LinkAccessSection,
  LinkAccessSectionProps,
} from "@/components/share/share-link-access";
import {
  RoleSelectControl,
  ShareUiStrings,
  getShareStrings,
} from "@/components/share/share-role-select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  SheetCollaborator,
  inviteSheetCollaborator,
  removeSheetCollaborator,
  updateCollaboratorPermission,
} from "@/lib/auth/share-store";
import { SharePermissionLevel } from "@/lib/supabase";

export { LinkAccessSection, RoleSelectControl, getShareStrings };
export type { LinkAccessSectionProps, ShareUiStrings };

export function InviteCollaboratorForm(props: {
  readonly sheetId: string;
  readonly strings: ShareUiStrings;
}): React.JSX.Element {
  const [identifier, setIdentifier] = React.useState<string>("");
  const [role, setRole] = React.useState<SharePermissionLevel>("edit");
  const [message, setMessage] = React.useState<string>("");

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!identifier.trim()) return;
    inviteSheetCollaborator({
      sheetId: props.sheetId,
      identifier,
      role,
      message,
    });
    setIdentifier("");
    setMessage("");
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Input
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder={props.strings.emailOrNamePlaceholder}
          aria-label={props.strings.emailOrNamePlaceholder}
          className="flex-1"
        />
        <RoleSelectControl
          value={role}
          strings={props.strings}
          onChange={setRole}
        />
        <Button type="submit" size="sm" disabled={!identifier.trim()}>
          <UserPlusIcon data-icon="inline-start" />
          {props.strings.inviteButton}
        </Button>
      </div>
      {identifier.trim().length > 0 && (
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={props.strings.messagePlaceholder}
          rows={2}
        />
      )}
    </form>
  );
}

export function CollaboratorListRow(props: {
  readonly collaborator: SheetCollaborator;
  readonly strings: ShareUiStrings;
}): React.JSX.Element {
  const { collaborator, strings } = props;
  return (
    <div className="flex items-center justify-between gap-2 py-1">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar size="sm">
          <AvatarFallback>{collaborator.initials}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-ui font-medium text-foreground">
            {collaborator.name}
          </span>
          <span className="truncate text-ui text-muted-foreground">
            {collaborator.email}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {collaborator.isOwner ? (
          <Badge variant="secondary">{strings.ownerBadge}</Badge>
        ) : (
          <>
            <RoleSelectControl
              value={collaborator.role}
              strings={strings}
              onChange={(nextRole) =>
                updateCollaboratorPermission(collaborator.id, nextRole)
              }
            />
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => removeSheetCollaborator(collaborator.id)}
              aria-label={collaborator.name}
            >
              <Trash2Icon className="text-muted-foreground" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
