"use client";

import * as React from "react";
import {
  CheckCircle2Icon,
  Loader2Icon,
  UserPlusIcon,
  XCircleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  checkUsernameAvailability,
  isValidUsernameFormat,
  registerInitiate,
} from "@/lib/auth/auth-store";

export function RegisterFormSection(props: {
  readonly isEnglish: boolean;
  readonly onInitiated: (email: string) => void;
}): React.JSX.Element {
  const [displayName, setDisplayName] = React.useState<string>("");
  const [username, setUsername] = React.useState<string>("");
  const [email, setEmail] = React.useState<string>("");
  const [password, setPassword] = React.useState<string>("");
  const [isCheckingUsername, setIsCheckingUsername] =
    React.useState<boolean>(false);
  const [usernameStatus, setUsernameStatus] = React.useState<
    "valid" | "taken" | "invalid" | null
  >(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);

  const handleUsernameChange = (val: string): void => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9_]/g, "");
    setUsername(cleaned);
    if (!cleaned) {
      setUsernameStatus(null);
      return;
    }
    if (!isValidUsernameFormat(cleaned)) {
      setUsernameStatus("invalid");
      return;
    }
    setIsCheckingUsername(true);
    void checkUsernameAvailability(cleaned).then((isAvailable) => {
      setIsCheckingUsername(false);
      setUsernameStatus(isAvailable ? "valid" : "taken");
    });
  };

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (usernameStatus !== "valid") return;
    setErrorMsg(null);
    setIsLoading(true);
    const res = await registerInitiate({
      name: displayName,
      username,
      email,
      password,
    });
    setIsLoading(false);
    if (!res.ok) {
      setErrorMsg(
        res.error ||
          (props.isEnglish
            ? "Registration failed."
            : "Registrierung fehlgeschlagen.")
      );
      return;
    }
    props.onInitiated(email);
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col gap-3 pt-2"
    >
      <Input
        type="text"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder={props.isEnglish ? "Full Name..." : "Vollständiger Name..."}
        required
      />
      <div className="relative">
        <Input
          type="text"
          value={username}
          onChange={(e) => handleUsernameChange(e.target.value)}
          placeholder={
            props.isEnglish
              ? "Username (@handle)..."
              : "Benutzername (@handle)..."
          }
          required
        />
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
          {isCheckingUsername && (
            <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
          )}
          {!isCheckingUsername && usernameStatus === "valid" && (
            <CheckCircle2Icon className="size-4 text-emerald-500" />
          )}
          {!isCheckingUsername && usernameStatus === "taken" && (
            <XCircleIcon className="size-4 text-destructive" />
          )}
        </div>
      </div>
      {usernameStatus === "taken" && (
        <p className="text-ui text-destructive">
          {props.isEnglish
            ? "Username is already taken."
            : "Benutzername ist bereits vergeben."}
        </p>
      )}
      <Input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={props.isEnglish ? "Email address..." : "E-Mail-Adresse..."}
        required
      />
      <Input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={props.isEnglish ? "Password..." : "Passwort..."}
        required
      />
      {errorMsg && (
        <p className="rounded-md bg-destructive/10 px-2.5 py-1.5 text-ui text-destructive">
          {errorMsg}
        </p>
      )}
      <Button
        type="submit"
        disabled={isLoading || usernameStatus !== "valid"}
        className="w-full"
      >
        {isLoading ? (
          <Loader2Icon className="animate-spin" data-icon="inline-start" />
        ) : (
          <UserPlusIcon data-icon="inline-start" />
        )}
        {props.isEnglish ? "Create Account" : "Konto erstellen"}
      </Button>
    </form>
  );
}
