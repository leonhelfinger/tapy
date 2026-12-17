"use client";

import * as React from "react";
import {
  GitHubIconSvg,
  GoogleIconSvg,
  LoginForm,
  OAuthProvidersSection,
} from "@/components/auth/login-oauth-section";
import { RegisterFormSection } from "@/components/auth/register-form-section";
import {
  OtpVerificationSection,
  PasskeyOnboardingSection,
} from "@/components/auth/auth-verification-sections";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signInWithOAuthProvider } from "@/lib/auth/auth-store";
import { accountsEnabled } from "@/lib/features";
import { useSettings } from "@/lib/settings-store";

export {
  GoogleIconSvg,
  GitHubIconSvg,
  LoginForm,
  OAuthProvidersSection,
  RegisterFormSection,
  OtpVerificationSection,
  PasskeyOnboardingSection,
};

export interface AuthModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

type RegisterStep = "form" | "otp" | "passkey";

export function AuthModal(props: AuthModalProps): React.JSX.Element | null {
  const [registerStep, setRegisterStep] = React.useState<RegisterStep>("form");
  const [pendingEmail, setPendingEmail] = React.useState<string>("");
  const [oauthError, setOauthError] = React.useState<string | null>(null);
  const [isOAuthLoading, setIsOAuthLoading] = React.useState<boolean>(false);
  const settings = useSettings();
  const isEnglish = settings.language === "en";

  // 1.0 is local-only: no sign-in/sign-up UI at all.
  if (!accountsEnabled) return null;

  const handleClose = (): void => {
    setRegisterStep("form");
    setPendingEmail("");
    setOauthError(null);
    setIsOAuthLoading(false);
    props.onOpenChange(false);
  };

  const handleOAuth = async (provider: "google" | "github"): Promise<void> => {
    setOauthError(null);
    setIsOAuthLoading(true);
    const res = await signInWithOAuthProvider(provider);
    setIsOAuthLoading(false);
    if (!res.ok) {
      setOauthError(
        res.error === "supabase-not-configured"
          ? isEnglish
            ? "Cloud sync is not configured."
            : "Cloud-Synchronisation ist nicht konfiguriert."
          : res.error ||
              (isEnglish ? "Sign in failed." : "Anmeldung fehlgeschlagen.")
      );
      return;
    }
    handleClose();
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEnglish ? "Welcome to Tapy" : "Willkommen bei Tapy"}
          </DialogTitle>
          <DialogDescription>
            {isEnglish
              ? "Sign in to sync your sheets across devices and collaborate in real-time."
              : "Melde dich an, um Sheets zu synchronisieren und gemeinsam zu bearbeiten."}
          </DialogDescription>
        </DialogHeader>

        {registerStep === "form" && (
          <>
            <Tabs defaultValue="login">
              <TabsList className="w-full">
                <TabsTrigger value="login" className="flex-1">
                  {isEnglish ? "Sign In" : "Anmelden"}
                </TabsTrigger>
                <TabsTrigger value="register" className="flex-1">
                  {isEnglish ? "Create Account" : "Konto erstellen"}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="login">
                <LoginForm isEnglish={isEnglish} onSuccess={handleClose} />
              </TabsContent>
              <TabsContent value="register">
                <RegisterFormSection
                  isEnglish={isEnglish}
                  onInitiated={(email) => {
                    setPendingEmail(email);
                    setRegisterStep("otp");
                  }}
                />
              </TabsContent>
            </Tabs>
            <OAuthProvidersSection
              isEnglish={isEnglish}
              isLoading={isOAuthLoading}
              errorMsg={oauthError}
              onSelect={handleOAuth}
            />
          </>
        )}

        {registerStep === "otp" && (
          <OtpVerificationSection
            email={pendingEmail}
            isEnglish={isEnglish}
            onVerified={() => setRegisterStep("passkey")}
          />
        )}

        {registerStep === "passkey" && (
          <PasskeyOnboardingSection
            isEnglish={isEnglish}
            onDone={handleClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
