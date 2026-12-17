import { getSupabaseClient } from "@/lib/supabase";
import { AuthActionResult } from "./auth-types";
import { commitAuthUser } from "./auth-state";

export async function signInWithOAuthProvider(
  provider: "google" | "github"
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: "auth-unavailable" };
  }

  if (typeof window === "undefined") {
    return { ok: false, error: "window-unavailable" };
  }

  const isGoogle = provider === "google";
  const redirectTo = `${window.location.origin}/app`;

  const { error } = await client.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      scopes: isGoogle ? "openid email profile" : "read:user user:email",
      queryParams: isGoogle
        ? {
            prompt: "select_account",
          }
        : undefined,
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function signInWithGoogle(): Promise<AuthActionResult> {
  return signInWithOAuthProvider("google");
}

export async function signInWithGithub(): Promise<AuthActionResult> {
  return signInWithOAuthProvider("github");
}

export async function signOutUser(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.auth.signOut();
    } catch {
      // Gracefully handle network offline disconnects
    }
  }
  commitAuthUser(null);
}
