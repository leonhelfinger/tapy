import { getSupabaseClient } from "@/lib/supabase";

export type AuthProviderType = "email" | "google" | "apple" | "github";

export interface RegisteredPasskey {
  readonly id: string;
  readonly name: string;
  readonly createdAt: number;
  readonly lastUsedAt: number;
}

export interface TapyUserProfile {
  readonly id: string;
  readonly name: string;
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly initials: string;
  readonly avatarUrl?: string;
  readonly provider: AuthProviderType;
  readonly createdAt: number;
  readonly phone?: string;
  readonly phoneVerified?: boolean;
  readonly totpEnabled?: boolean;
  readonly passkeys?: ReadonlyArray<RegisteredPasskey>;
}

export interface AuthActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

export const STORAGE_KEY_AUTH_USER = "tapy.auth.user.v2";
export const EMAIL_VALIDATION_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_VALIDATION_PATTERN = /^[a-z0-9_]{3,20}$/;

export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "system",
  "support",
  "tapy",
  "help",
  "moderator",
]);

export function computeUserInitials(nameOrEmail: string): string {
  const cleaned = nameOrEmail.trim();
  if (!cleaned) return "TP";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function isValidUsernameFormat(raw: string): boolean {
  return USERNAME_VALIDATION_PATTERN.test(raw.trim().toLowerCase());
}

export function validateCredentials(
  email: string,
  password: string
): string | null {
  if (!EMAIL_VALIDATION_PATTERN.test(email.trim())) {
    return "invalid-email";
  }
  if (password.length < 6) {
    return "short-password";
  }
  return null;
}

export async function checkUsernameAvailability(
  rawUsername: string
): Promise<boolean> {
  const normalized = rawUsername.trim().toLowerCase();
  if (!isValidUsernameFormat(normalized)) return false;
  if (RESERVED_USERNAMES.has(normalized)) return false;

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from("profiles")
        .select("username")
        .eq("username", normalized)
        .maybeSingle();
      if (!error && data) return false;
    } catch {
      return true;
    }
  }
  return true;
}
