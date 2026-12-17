"use client";

import * as React from "react";
import { CloudIcon, LogInIcon, LogOutIcon, UserCheckIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  TapyUserProfile,
  signOutUser,
  updateUserProfile,
  useAuth,
} from "@/lib/auth/auth-store";
import { useSettings } from "@/lib/settings-store";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";
import { PasskeysListSection } from "@/components/settings/passkeys-section";
import { TotpMfaSection } from "@/components/settings/totp-mfa-section";
import {
  PasswordChangeSection,
  PhoneSecuritySection,
} from "@/components/settings/profile-contact-sections";

export {
  PasskeysListSection,
  TotpMfaSection,
  PhoneSecuritySection,
  PasswordChangeSection,
};

export interface ProfileSettingsPageProps {
  readonly sheetsCount: number;
  readonly onOpenAuth: () => void;
}

function GuestProfileSection(props: {
  readonly isEnglish: boolean;
  readonly sheetsCount: number;
  readonly onOpenAuth: () => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-3.5">
            <Avatar size="lg">
              <AvatarFallback>GT</AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-0.5">
              <span className="text-title font-medium tracking-[-0.015em] text-foreground">
                {props.isEnglish ? "Guest Account" : "Gast-Modus"}
              </span>
              <span className="text-ui text-muted-foreground">
                {props.isEnglish
                  ? `${props.sheetsCount} local sheets · Sign in to enable cloud sync`
                  : `${props.sheetsCount} lokale Sheets · Anmelden für Cloud-Synchronisation`}
              </span>
            </div>
          </div>
          <Button size="sm" onClick={props.onOpenAuth}>
            <LogInIcon data-icon="inline-start" />
            {props.isEnglish ? "Sign In / Register" : "Anmelden / Registrieren"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function AuthenticatedProfileSection(props: {
  readonly user: TapyUserProfile;
  readonly isEnglish: boolean;
  readonly sheetsCount: number;
}): React.JSX.Element {
  const [nameDraft, setNameDraft] = React.useState<string>(
    props.user.displayName || props.user.name
  );
  const [usernameDraft, setUsernameDraft] = React.useState<string>(
    props.user.username || ""
  );

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardContent className="flex items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-3.5">
            <Avatar size="lg">
              {props.user.avatarUrl ? (
                <AvatarImage
                  src={props.user.avatarUrl}
                  alt={props.user.displayName || props.user.name}
                />
              ) : null}
              <AvatarFallback>{props.user.initials}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="text-title font-medium tracking-[-0.015em] text-foreground">
                  {props.user.displayName || props.user.name}
                </span>
                <Badge variant="secondary">Tapy ID</Badge>
              </div>
              <div className="flex items-center gap-2 text-ui text-muted-foreground">
                <span className="font-medium text-foreground">
                  @{props.user.username}
                </span>
                <span>·</span>
                <span>{props.user.email}</span>
              </div>
            </div>
          </div>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => void signOutUser()}
          >
            <LogOutIcon data-icon="inline-start" />
            {props.isEnglish ? "Sign Out" : "Abmelden"}
          </Button>
        </CardContent>
      </Card>

      <SettingsGroupSection
        heading={props.isEnglish ? "Account Information" : "Kontoinformationen"}
      >
        <div className="flex items-center justify-between gap-4">
          <span className="text-ui font-medium text-foreground">
            {props.isEnglish ? "Display Name" : "Anzeigename"}
          </span>
          <div className="flex items-center gap-2">
            <Input
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              className="w-48"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateUserProfile({ displayName: nameDraft })}
            >
              <UserCheckIcon data-icon="inline-start" />
              {props.isEnglish ? "Save" : "Speichern"}
            </Button>
          </div>
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <span className="text-ui font-medium text-foreground">
            {props.isEnglish ? "Username" : "Benutzername"}
          </span>
          <div className="flex items-center gap-2">
            <Input
              value={usernameDraft}
              onChange={(e) => setUsernameDraft(e.target.value)}
              className="w-48"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateUserProfile({ username: usernameDraft })}
            >
              <UserCheckIcon data-icon="inline-start" />
              {props.isEnglish ? "Save" : "Speichern"}
            </Button>
          </div>
        </div>
        <Separator />
        <div className="flex items-center justify-between text-ui">
          <span className="font-medium text-foreground">
            {props.isEnglish ? "Cloud Sync Status" : "Cloud-Synchronisation"}
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <CloudIcon className="size-3.5 text-primary" />
            {props.sheetsCount}{" "}
            {props.isEnglish ? "Sheets synced" : "Sheets verknüpft"}
          </span>
        </div>
      </SettingsGroupSection>

      <PasskeysListSection
        passkeys={props.user.passkeys || []}
        isEnglish={props.isEnglish}
      />

      <TotpMfaSection
        isEnabled={Boolean(props.user.totpEnabled)}
        isEnglish={props.isEnglish}
      />

      <PhoneSecuritySection
        currentPhone={props.user.phone}
        isVerified={props.user.phoneVerified}
        isEnglish={props.isEnglish}
      />

      <PasswordChangeSection isEnglish={props.isEnglish} />
    </div>
  );
}

export function ProfileSettingsPage(
  props: ProfileSettingsPageProps
): React.JSX.Element {
  const { user } = useAuth();
  const settings = useSettings();
  const isEnglish = settings.language === "en";

  if (!user) {
    return (
      <GuestProfileSection
        isEnglish={isEnglish}
        sheetsCount={props.sheetsCount}
        onOpenAuth={props.onOpenAuth}
      />
    );
  }
  return (
    <AuthenticatedProfileSection
      user={user}
      isEnglish={isEnglish}
      sheetsCount={props.sheetsCount}
    />
  );
}
