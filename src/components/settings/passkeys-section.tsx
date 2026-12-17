"use client";

import * as React from "react";
import {
  FingerprintIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  RegisteredPasskey,
  createWebAuthnPasskey,
  removeWebAuthnPasskey,
} from "@/lib/auth/auth-store";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";

export function PasskeysListSection(props: {
  readonly passkeys: ReadonlyArray<RegisteredPasskey>;
  readonly isEnglish: boolean;
}): React.JSX.Element {
  const [isAdding, setIsAdding] = React.useState<boolean>(false);

  const handleAddPasskey = async (): Promise<void> => {
    setIsAdding(true);
    await createWebAuthnPasskey();
    setIsAdding(false);
  };

  return (
    <SettingsGroupSection
      heading={props.isEnglish ? "Passkeys (WebAuthn)" : "Passkeys (WebAuthn)"}
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col">
            <span className="text-ui font-medium text-foreground">
              {props.isEnglish
                ? "Passwordless Authentication"
                : "Passwortlose Anmeldung"}
            </span>
            <span className="text-ui text-muted-foreground">
              {props.isEnglish
                ? "Sign in with Touch ID, Face ID or your iCloud Keychain."
                : "Mit Touch ID, Face ID oder iCloud Schlüsselbund ohne Passwort anmelden."}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isAdding}
            onClick={() => void handleAddPasskey()}
          >
            {isAdding ? (
              <Loader2Icon className="animate-spin" data-icon="inline-start" />
            ) : (
              <PlusIcon data-icon="inline-start" />
            )}
            {props.isEnglish ? "Add Passkey" : "Neuen Passkey hinzufügen"}
          </Button>
        </div>

        {props.passkeys.length === 0 ? (
          <div className="rounded-md border border-dashed border-border/80 p-3 text-center text-ui text-muted-foreground">
            {props.isEnglish
              ? "No passkeys registered yet. Add one for instant sign in."
              : "Noch kein Passkey hinterlegt. Füge einen für sofortigen Login hinzu."}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {props.passkeys.map((pk) => (
              <div
                key={pk.id}
                className="flex items-center justify-between rounded-md border border-hairline bg-chip-surface px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <FingerprintIcon className="size-4" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-ui font-medium text-foreground">
                      {pk.name}
                    </span>
                    <span className="text-ui text-muted-foreground">
                      {props.isEnglish
                        ? `Added ${new Date(pk.createdAt).toLocaleDateString()}`
                        : `Erstellt am ${new Date(pk.createdAt).toLocaleDateString("de-DE")}`}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeWebAuthnPasskey(pk.id)}
                  aria-label="Remove passkey"
                >
                  <Trash2Icon className="size-3.5 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </SettingsGroupSection>
  );
}
