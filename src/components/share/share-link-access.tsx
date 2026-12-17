"use client";

import * as React from "react";
import {
  CheckIcon,
  CopyIcon,
  GlobeIcon,
  Link2Icon,
  LockIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  RoleSelectControl,
  ShareUiStrings,
} from "@/components/share/share-role-select";
import { updateSheetLinkSettings } from "@/lib/auth/share-store";
import { ShareAccessScope, SharePermissionLevel } from "@/lib/supabase";

export interface LinkAccessSectionProps {
  readonly sheetId: string;
  readonly accessScope: ShareAccessScope;
  readonly linkRole: SharePermissionLevel;
  readonly shareUrl: string;
  readonly strings: ShareUiStrings;
}

export function LinkAccessSection(
  props: LinkAccessSectionProps
): React.JSX.Element {
  const [copied, setCopied] = React.useState<boolean>(false);

  const handleCopy = (): void => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(props.shareUrl);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-ui font-medium text-foreground">
          <Link2Icon className="size-3.5 text-primary" />
          {props.strings.linkAccessHeading}
        </span>
        {props.accessScope === "anyone" && (
          <RoleSelectControl
            value={props.linkRole}
            strings={props.strings}
            onChange={(nextRole) =>
              updateSheetLinkSettings(props.sheetId, { linkRole: nextRole })
            }
          />
        )}
      </div>
      <RadioGroup
        value={props.accessScope}
        onValueChange={(val) =>
          updateSheetLinkSettings(props.sheetId, {
            accessScope: val as ShareAccessScope,
          })
        }
      >
        <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-2.5 hover:bg-surface-hover">
          <RadioGroupItem value="invited" />
          <LockIcon className="size-4 shrink-0 text-muted-foreground" />
          <div className="flex flex-col">
            <span className="text-ui font-medium text-foreground">
              {props.strings.scopeInvitedTitle}
            </span>
            <span className="text-ui text-muted-foreground">
              {props.strings.scopeInvitedDesc}
            </span>
          </div>
        </label>
        <label className="flex cursor-pointer items-center gap-3 rounded-md border border-border p-2.5 hover:bg-surface-hover">
          <RadioGroupItem value="anyone" />
          <GlobeIcon className="size-4 shrink-0 text-primary" />
          <div className="flex flex-col">
            <span className="text-ui font-medium text-foreground">
              {props.strings.scopeAnyoneTitle}
            </span>
            <span className="text-ui text-muted-foreground">
              {props.strings.scopeAnyoneDesc}
            </span>
          </div>
        </label>
      </RadioGroup>
      <Button variant="secondary" onClick={handleCopy} className="w-full">
        {copied ? (
          <CheckIcon data-icon="inline-start" />
        ) : (
          <CopyIcon data-icon="inline-start" />
        )}
        {copied ? props.strings.linkCopiedButton : props.strings.copyLinkButton}
      </Button>
    </div>
  );
}
