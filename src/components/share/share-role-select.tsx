"use client";

import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SharePermissionLevel } from "@/lib/supabase";

export interface ShareUiStrings {
  readonly modalTitle: string;
  readonly modalSubtitle: string;
  readonly addPeopleHeading: string;
  readonly emailOrNamePlaceholder: string;
  readonly messagePlaceholder: string;
  readonly inviteButton: string;
  readonly peopleWithAccess: string;
  readonly ownerBadge: string;
  readonly roleEdit: string;
  readonly roleComment: string;
  readonly roleView: string;
  readonly linkAccessHeading: string;
  readonly scopeInvitedTitle: string;
  readonly scopeInvitedDesc: string;
  readonly scopeAnyoneTitle: string;
  readonly scopeAnyoneDesc: string;
  readonly copyLinkButton: string;
  readonly linkCopiedButton: string;
  readonly exportHeading: string;
}

export function getShareStrings(isEn: boolean): ShareUiStrings {
  if (isEn) {
    return {
      modalTitle: "Share this Sheet",
      modalSubtitle: "Invite team members, manage link permissions or export.",
      addPeopleHeading: "People with access",
      emailOrNamePlaceholder: "Add people by email or username...",
      messagePlaceholder: "Add an optional message...",
      inviteButton: "Invite",
      peopleWithAccess: "Collaborators",
      ownerBadge: "Owner",
      roleEdit: "Can edit",
      roleComment: "Can comment",
      roleView: "Can view",
      linkAccessHeading: "Collaboration link",
      scopeInvitedTitle: "Only invited people",
      scopeInvitedDesc: "Only added collaborators can open this link",
      scopeAnyoneTitle: "Anyone with the link",
      scopeAnyoneDesc: "Anyone on the internet with the link can access",
      copyLinkButton: "Copy link",
      linkCopiedButton: "Link copied!",
      exportHeading: "Download & Export",
    };
  }
  return {
    modalTitle: "Sheet teilen",
    modalSubtitle:
      "Lade Personen ein, verwalte den Freigabe-Link oder exportiere das Sheet.",
    addPeopleHeading: "Personen hinzufügen",
    emailOrNamePlaceholder: "E-Mail-Adresse oder Benutzername eingeben...",
    messagePlaceholder: "Nachricht hinzufügen (optional)...",
    inviteButton: "Einladen",
    peopleWithAccess: "Personen mit Zugriff",
    ownerBadge: "Eigentümer",
    roleEdit: "Bearbeiten",
    roleComment: "Kommentieren",
    roleView: "Anzeigen",
    linkAccessHeading: "Freigabe-Link",
    scopeInvitedTitle: "Nur eingeladene Personen",
    scopeInvitedDesc: "Nur freigegebene Personen können den Link öffnen",
    scopeAnyoneTitle: "Jeder mit dem Link",
    scopeAnyoneDesc: "Jeder mit dem Link kann auf dieses Sheet zugreifen",
    copyLinkButton: "Link kopieren",
    linkCopiedButton: "Link kopiert!",
    exportHeading: "Herunterladen & Exportieren",
  };
}

export function RoleSelectControl(props: {
  readonly value: SharePermissionLevel;
  readonly strings: ShareUiStrings;
  readonly onChange: (nextRole: SharePermissionLevel) => void;
}): React.JSX.Element {
  const itemsMap: Record<SharePermissionLevel, string> = {
    edit: props.strings.roleEdit,
    comment: props.strings.roleComment,
    view: props.strings.roleView,
  };
  return (
    <Select
      value={props.value}
      items={itemsMap}
      onValueChange={(val) => {
        if (val) props.onChange(val as SharePermissionLevel);
      }}
    >
      <SelectTrigger size="sm" aria-label={props.strings.roleEdit}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="edit">{props.strings.roleEdit}</SelectItem>
        <SelectItem value="comment">{props.strings.roleComment}</SelectItem>
        <SelectItem value="view">{props.strings.roleView}</SelectItem>
      </SelectContent>
    </Select>
  );
}
