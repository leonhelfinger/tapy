import { getSupabaseClient } from "@/lib/supabase";
import {
  AuthActionResult,
  checkUsernameAvailability,
  isValidUsernameFormat,
  validateCredentials,
} from "./auth-types";
import { commitAuthUser, getClientAuthSnapshot, syncProfileFromSupabase } from "./auth-state";

const AUTH_UNAVAILABLE: AuthActionResult = {
  ok: false,
  error: "auth-unavailable",
};

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const validationError = validateCredentials(email, password);
  if (validationError) return { ok: false, error: validationError };

  const client = getSupabaseClient();
  if (!client) return AUTH_UNAVAILABLE;

  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });
  if (error || !data.user) return { ok: false, error: error?.message };

  await syncProfileFromSupabase(
    data.user.id,
    normalizedEmail,
    (data.user.user_metadata?.display_name as string) ||
      (data.user.user_metadata?.full_name as string),
    data.user.user_metadata?.username as string,
    "email"
  );
  return { ok: true };
}

export async function registerInitiate(params: {
  readonly name: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}): Promise<AuthActionResult> {
  const trimmedName = params.name.trim();
  if (trimmedName.length < 2) return { ok: false, error: "invalid-name" };
  const normalizedUsername = params.username.trim().toLowerCase();
  if (!isValidUsernameFormat(normalizedUsername)) {
    return { ok: false, error: "invalid-username" };
  }

  const validationError = validateCredentials(params.email, params.password);
  if (validationError) return { ok: false, error: validationError };

  const client = getSupabaseClient();
  if (!client) return AUTH_UNAVAILABLE;

  const isAvailable = await checkUsernameAvailability(normalizedUsername);
  if (!isAvailable) return { ok: false, error: "username-taken" };

  const { error } = await client.auth.signUp({
    email: params.email.trim().toLowerCase(),
    password: params.password,
    options: {
      data: {
        display_name: trimmedName,
        username: normalizedUsername,
      },
    },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function verifySignupOtp(
  email: string,
  token: string
): Promise<AuthActionResult> {
  const cleanedToken = token.trim().replace(/\s+/g, "");
  if (cleanedToken.length !== 6) return { ok: false, error: "invalid-otp" };

  const client = getSupabaseClient();
  if (!client) return AUTH_UNAVAILABLE;

  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await client.auth.verifyOtp({
    email: normalizedEmail,
    token: cleanedToken,
    type: "signup",
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message || "invalid-otp" };
  }

  const metadata = data.user.user_metadata ?? {};
  await syncProfileFromSupabase(
    data.user.id,
    normalizedEmail,
    (metadata.display_name as string) || (metadata.full_name as string),
    metadata.username as string,
    "email"
  );
  return { ok: true };
}

export async function updateUserPassword(
  nextPassword: string
): Promise<AuthActionResult> {
  if (nextPassword.length < 6) {
    return { ok: false, error: "short-password" };
  }

  const client = getSupabaseClient();
  if (!client) return AUTH_UNAVAILABLE;

  const { error } = await client.auth.updateUser({ password: nextPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export function updateUserProfile(partial: {
  readonly name?: string;
  readonly displayName?: string;
  readonly username?: string;
  readonly email?: string;
}): void {
  const cachedAuthUser = getClientAuthSnapshot();
  if (!cachedAuthUser) return;
  const nextName =
    partial.displayName?.trim() ||
    partial.name?.trim() ||
    cachedAuthUser.displayName;
  const nextUsername = partial.username?.trim().toLowerCase() || cachedAuthUser.username;
  const nextEmail = partial.email?.trim() || cachedAuthUser.email;
  commitAuthUser({
    ...cachedAuthUser,
    name: nextName,
    displayName: nextName,
    username: nextUsername,
    email: nextEmail,
  });
}
