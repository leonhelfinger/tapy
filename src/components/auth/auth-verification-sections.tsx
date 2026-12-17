"use client";

import * as React from "react";
import { FingerprintIcon, Loader2Icon, ShieldCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { createWebAuthnPasskey, verifySignupOtp } from "@/lib/auth/auth-store";

export function OtpVerificationSection(props: {
  readonly email: string;
  readonly isEnglish: boolean;
  readonly onVerified: () => void;
}): React.JSX.Element {
  const [token, setToken] = React.useState<string>("");
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const handleVerify = async (): Promise<void> => {
    if (token.length !== 6) return;
    setErrorMsg(null);
    setIsLoading(true);
    const res = await verifySignupOtp(props.email, token);
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(
        props.isEnglish
          ? "Invalid verification code."
          : "Ungültiger Bestätigungscode."
      );
      return;
    }
    props.onVerified();
  };

  return (
    <div className="flex flex-col gap-4 py-2 text-center">
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
          <ShieldCheckIcon className="size-5" />
        </div>
        <span className="text-title font-medium tracking-[-0.015em] text-foreground">
          {props.isEnglish ? "Verify your Email" : "E-Mail bestätigen"}
        </span>
        <span className="text-ui text-muted-foreground">
          {props.isEnglish
            ? `We sent a 6-digit confirmation code to ${props.email}`
            : `Wir haben einen 6-stelligen Bestätigungscode an ${props.email} gesendet`}
        </span>
      </div>

      <div className="flex justify-center py-2">
        <InputOTP
          maxLength={6}
          value={token}
          onChange={(val) => {
            setToken(val);
            if (val.length === 6) {
              void verifySignupOtp(props.email, val).then((res) => {
                if (res.ok) props.onVerified();
                else
                  setErrorMsg(
                    props.isEnglish ? "Invalid code." : "Ungültiger Code."
                  );
              });
            }
          }}
        >
          <InputOTPGroup>
            <InputOTPSlot index={0} />
            <InputOTPSlot index={1} />
            <InputOTPSlot index={2} />
            <InputOTPSlot index={3} />
            <InputOTPSlot index={4} />
            <InputOTPSlot index={5} />
          </InputOTPGroup>
        </InputOTP>
      </div>

      {errorMsg && (
        <p className="rounded-md bg-destructive/10 px-2.5 py-1 text-ui text-destructive">
          {errorMsg}
        </p>
      )}

      <Button
        type="button"
        disabled={token.length !== 6 || isLoading}
        onClick={() => void handleVerify()}
        className="w-full"
      >
        {isLoading && (
          <Loader2Icon className="animate-spin" data-icon="inline-start" />
        )}
        {props.isEnglish ? "Confirm Code" : "Code bestätigen"}
      </Button>
    </div>
  );
}

export function PasskeyOnboardingSection(props: {
  readonly isEnglish: boolean;
  readonly onDone: () => void;
}): React.JSX.Element {
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const handleCreatePasskey = async (): Promise<void> => {
    setIsLoading(true);
    await createWebAuthnPasskey();
    setIsLoading(false);
    props.onDone();
  };

  return (
    <div className="flex flex-col items-center gap-4 py-2 text-center">
      <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <FingerprintIcon className="size-5" />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-ui font-medium text-foreground">
          {props.isEnglish ? "Add a Passkey" : "Passkey hinzufügen"}
        </span>
        <span className="text-ui text-muted-foreground">
          {props.isEnglish
            ? "Sign in faster and securely with Touch ID, Face ID or your iCloud Keychain without passwords."
            : "Melde dich blitzschnell und sicher mit Touch ID, Face ID oder deinem iCloud Schlüsselbund ohne Passwort an."}
        </span>
      </div>

      <div className="flex w-full flex-col gap-2 pt-2">
        <Button
          type="button"
          disabled={isLoading}
          onClick={() => void handleCreatePasskey()}
          className="w-full"
        >
          {isLoading ? (
            <Loader2Icon className="animate-spin" data-icon="inline-start" />
          ) : (
            <FingerprintIcon data-icon="inline-start" />
          )}
          {props.isEnglish ? "Create Passkey" : "Passkey erstellen"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={props.onDone}
          className="w-full"
        >
          {props.isEnglish ? "Skip for now" : "Jetzt überspringen"}
        </Button>
      </div>
    </div>
  );
}
