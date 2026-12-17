"use client";

import * as React from "react";
import {
  Loader2Icon,
  QrCodeIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Separator } from "@/components/ui/separator";
import {
  disableMfaTotp,
  enrollMfaTotp,
  verifyMfaTotp,
} from "@/lib/auth/auth-store";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";

export function TotpMfaSection(props: {
  readonly isEnabled: boolean;
  readonly isEnglish: boolean;
}): React.JSX.Element {
  const [isEnrolling, setIsEnrolling] = React.useState<boolean>(false);
  const [secret, setSecret] = React.useState<string>("");
  const [qrCodeUri, setQrCodeUri] = React.useState<string>("");
  const [token, setToken] = React.useState<string>("");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const startEnrollment = async (): Promise<void> => {
    setIsEnrolling(true);
    const data = await enrollMfaTotp();
    if (!data.ok) {
      setIsEnrolling(false);
      setErrorMsg(
        props.isEnglish
          ? "Could not start two-factor setup."
          : "Die Zwei-Faktor-Einrichtung konnte nicht gestartet werden."
      );
      return;
    }
    setSecret(data.secret);
    setQrCodeUri(data.qrCodeUri);
  };

  const handleDisable = async (): Promise<void> => {
    setIsLoading(true);
    const res = await disableMfaTotp();
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(
        props.isEnglish
          ? "Could not disable two-factor authentication."
          : "Die Zwei-Faktor-Authentifizierung konnte nicht deaktiviert werden."
      );
    }
  };

  const handleVerify = async (): Promise<void> => {
    if (token.length !== 6) return;
    setErrorMsg(null);
    setIsLoading(true);
    const res = await verifyMfaTotp(token);
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(props.isEnglish ? "Invalid 6-digit code." : "Ungültiger 6-stelliger Code.");
      return;
    }
    setIsEnrolling(false);
    setToken("");
  };

  return (
    <SettingsGroupSection
      heading={props.isEnglish ? "Authenticator App (2FA)" : "Authenticator-App (TOTP)"}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-ui font-medium text-foreground">
              {props.isEnglish ? "Two-Factor Authentication" : "Zwei-Faktor-Authentifizierung"}
            </span>
            <span className="text-ui text-muted-foreground">
              {props.isEnglish
                ? "Protect your account with Google Authenticator, 1Password or Authy."
                : "Schütze dein Konto zusätzlich mit Google Authenticator oder 1Password."}
            </span>
          </div>
          {props.isEnabled ? (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                <ShieldCheckIcon className="size-3 inline-block me-1" />
                {props.isEnglish ? "Enabled" : "Aktiviert"}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() => void handleDisable()}
              >
                {props.isEnglish ? "Disable" : "Deaktivieren"}
              </Button>
            </div>
          ) : (
            !isEnrolling && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void startEnrollment()}
              >
                <QrCodeIcon data-icon="inline-start" />
                {props.isEnglish ? "Set up 2FA" : "2FA einrichten"}
              </Button>
            )
          )}
        </div>

        {isEnrolling && !props.isEnabled && (
          <div className="flex flex-col gap-3 rounded-md border border-hairline-strong bg-chip-surface p-3.5">
            <div className="flex items-start gap-4">
              {qrCodeUri && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrCodeUri}
                  alt=""
                  className="size-24 shrink-0 rounded-md border border-hairline-strong bg-card p-1.5"
                />
              )}
              <div className="flex flex-col gap-1.5">
                <span className="text-ui font-medium text-foreground">
                  {props.isEnglish ? "1. Scan QR Code or enter key" : "1. QR-Code scannen oder Schlüssel eingeben"}
                </span>
                <span className="text-ui text-muted-foreground">
                  {props.isEnglish
                    ? "Open your authenticator app and scan this code or manually enter the key:"
                    : "Öffne deine Authenticator-App und scanne diesen Code oder trage den Schlüssel ein:"}
                </span>
                <code className="w-fit rounded-md bg-chip-surface border border-chip-border px-2 py-0.5 font-mono text-ui font-medium text-primary">
                  {secret}
                </code>
              </div>
            </div>

            <Separator />

            <div className="flex flex-col gap-2">
              <span className="text-ui font-medium text-foreground">
                {props.isEnglish ? "2. Enter 6-digit confirmation code" : "2. 6-stelligen Bestätigungscode eingeben"}
              </span>
              <div className="flex items-center gap-3">
                <InputOTP maxLength={6} value={token} onChange={setToken}>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
                <Button
                  type="button"
                  size="sm"
                  disabled={token.length !== 6 || isLoading}
                  onClick={() => void handleVerify()}
                >
                  {isLoading && <Loader2Icon className="animate-spin" data-icon="inline-start" />}
                  {props.isEnglish ? "Verify & Enable" : "Aktivieren & Bestätigen"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEnrolling(false)}
                >
                  {props.isEnglish ? "Cancel" : "Abbrechen"}
                </Button>
              </div>
              {errorMsg && (
                <span className="text-ui text-destructive">{errorMsg}</span>
              )}
            </div>
          </div>
        )}
      </div>
    </SettingsGroupSection>
  );
}
