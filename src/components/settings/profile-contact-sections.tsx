"use client";

import * as React from "react";
import {
  CheckCircle2Icon,
  KeyRoundIcon,
  Loader2Icon,
  PhoneIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import {
  removePhoneNumber,
  sendPhoneVerificationCode,
  updateUserPassword,
  verifyPhoneCode,
} from "@/lib/auth/auth-store";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";

export function PhoneSecuritySection(props: {
  readonly currentPhone?: string;
  readonly isVerified?: boolean;
  readonly isEnglish: boolean;
}): React.JSX.Element {
  const [phone, setPhone] = React.useState<string>(props.currentPhone || "");
  const [codeSent, setCodeSent] = React.useState<boolean>(false);
  const [otp, setOtp] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [msg, setMsg] = React.useState<string | null>(null);

  const handleSendCode = async (): Promise<void> => {
    setIsLoading(true);
    setMsg(null);
    const res = await sendPhoneVerificationCode(phone);
    setIsLoading(false);
    if (!res.ok) {
      setMsg(
        props.isEnglish ? "Invalid phone number." : "Ungültige Telefonnummer."
      );
      return;
    }
    setCodeSent(true);
    setMsg(props.isEnglish ? "Code sent via SMS." : "Code per SMS gesendet.");
  };

  const handleVerifyCode = async (): Promise<void> => {
    setIsLoading(true);
    setMsg(null);
    const res = await verifyPhoneCode(phone, otp);
    setIsLoading(false);
    if (!res.ok) {
      setMsg(props.isEnglish ? "Invalid SMS code." : "Ungültiger SMS-Code.");
      return;
    }
    setCodeSent(false);
    setOtp("");
    setMsg(
      props.isEnglish
        ? "Phone number verified!"
        : "Telefonnummer erfolgreich verifiziert!"
    );
  };

  return (
    <SettingsGroupSection
      heading={
        props.isEnglish
          ? "Phone Number & SMS"
          : "Telefonnummer (SMS-Sicherheitscodes)"
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-ui font-medium text-foreground">
              {props.isEnglish
                ? "SMS Security Codes"
                : "Sicherheitscodes per SMS"}
            </span>
            <span className="text-ui text-muted-foreground">
              {props.isEnglish
                ? "Use your mobile phone number for account recovery and 2-step verification."
                : "Nutze deine Handynummer für Kontowiederherstellung und SMS-Codes."}
            </span>
          </div>
          {props.isVerified && props.currentPhone && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                <ShieldCheckIcon className="size-3 inline-block me-1" />
                {props.isEnglish ? "Verified" : "Verifiziert"}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => removePhoneNumber()}
              >
                {props.isEnglish ? "Remove" : "Entfernen"}
              </Button>
            </div>
          )}
        </div>

        {(!props.isVerified || !props.currentPhone) && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <Input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+49 170 1234567"
                className="max-w-xs"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={phone.length < 8 || isLoading || codeSent}
                onClick={() => void handleSendCode()}
              >
                <PhoneIcon data-icon="inline-start" />
                {props.isEnglish ? "Send Code" : "Sicherheitscode senden"}
              </Button>
            </div>

            {codeSent && (
              <div className="flex items-center gap-3 pt-1">
                <InputOTP maxLength={6} value={otp} onChange={setOtp}>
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
                  disabled={otp.length !== 6 || isLoading}
                  onClick={() => void handleVerifyCode()}
                >
                  {isLoading && (
                    <Loader2Icon
                      className="animate-spin"
                      data-icon="inline-start"
                    />
                  )}
                  {props.isEnglish ? "Verify Phone" : "Handynummer bestätigen"}
                </Button>
              </div>
            )}

            {msg && <span className="text-ui text-primary">{msg}</span>}
          </div>
        )}
      </div>
    </SettingsGroupSection>
  );
}

export function PasswordChangeSection(props: {
  readonly isEnglish: boolean;
}): React.JSX.Element {
  const [nextPass, setNextPass] = React.useState<string>("");
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);

  const handlePasswordSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    const res = await updateUserPassword(nextPass);
    if (!res.ok) {
      setStatusMsg(
        props.isEnglish
          ? "Password must be at least 6 characters."
          : "Passwort muss mindestens 6 Zeichen lang sein."
      );
      return;
    }
    setNextPass("");
    setStatusMsg(
      props.isEnglish
        ? "Password updated successfully."
        : "Passwort wurde erfolgreich geändert."
    );
  };

  return (
    <SettingsGroupSection heading={props.isEnglish ? "Password" : "Passwort"}>
      <form
        onSubmit={(e) => void handlePasswordSubmit(e)}
        className="flex items-center gap-2"
      >
        <Input
          type="password"
          value={nextPass}
          onChange={(e) => setNextPass(e.target.value)}
          placeholder={
            props.isEnglish
              ? "New password (min. 6 chars)..."
              : "Neues Passwort (mind. 6 Zeichen)..."
          }
          className="flex-1"
        />
        <Button type="submit" variant="secondary" size="sm">
          <KeyRoundIcon data-icon="inline-start" />
          {props.isEnglish ? "Change Password" : "Passwort ändern"}
        </Button>
      </form>
      {statusMsg && (
        <span className="flex items-center gap-1.5 text-ui text-primary">
          <CheckCircle2Icon className="size-3.5" />
          {statusMsg}
        </span>
      )}
    </SettingsGroupSection>
  );
}
