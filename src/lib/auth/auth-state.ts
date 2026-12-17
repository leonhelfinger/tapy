import { accountsEnabled } from "@/lib/features";
import { getSupabaseClient, isUuid } from "@/lib/supabase";
import {
  AuthProviderType,
  computeUserInitials,
  RegisteredPasskey,
  STORAGE_KEY_AUTH_USER,
  TapyUserProfile,
} from "./auth-types";

let cachedAuthUser: TapyUserProfile | null = null;
let hasHydratedAuth = false;
const authListeners = new Set<() => void>();

function parseStoredUser(rawJson: string): TapyUserProfile | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.id !== "string" || typeof record.email !== "string") {
      return null;
    }
    const displayName =
      typeof record.displayName === "string" && record.displayName.trim()
        ? record.displayName
        : typeof record.name === "string" && record.name.trim()
          ? record.name
          : record.email.split("@")[0];
    const username =
      typeof record.username === "string" && record.username.trim()
        ? record.username
        : record.email
            .split("@")[0]
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "");

    const provider: AuthProviderType =
      record.provider === "google" ||
      record.provider === "apple" ||
      record.provider === "github"
        ? record.provider
        : "email";

    return {
      id: record.id,
      name: displayName,
      displayName,
      username,
      email: record.email,
      avatarUrl:
        typeof record.avatarUrl === "string" ? record.avatarUrl : undefined,
      initials: computeUserInitials(displayName),
      provider,
      createdAt:
        typeof record.createdAt === "number" ? record.createdAt : Date.now(),
      phone: typeof record.phone === "string" ? record.phone : undefined,
      phoneVerified: Boolean(record.phoneVerified),
      totpEnabled: Boolean(record.totpEnabled),
      passkeys: Array.isArray(record.passkeys)
        ? (record.passkeys as RegisteredPasskey[])
        : [],
    };
  } catch {
    return null;
  }
}

export function commitAuthUser(nextUser: TapyUserProfile | null): void {
  cachedAuthUser = nextUser;
  if (typeof window !== "undefined") {
    if (nextUser) {
      window.localStorage.setItem(
        STORAGE_KEY_AUTH_USER,
        JSON.stringify(nextUser)
      );
    } else {
      window.localStorage.removeItem(STORAGE_KEY_AUTH_USER);
    }
  }
  authListeners.forEach((listener) => listener());
}

export async function syncProfileFromSupabase(
  userId: string,
  fallbackEmail: string,
  fallbackName?: string,
  fallbackUsername?: string,
  provider: AuthProviderType = "email",
  fallbackAvatarUrl?: string
): Promise<void> {
  const client = getSupabaseClient();
  let displayName = fallbackName || fallbackEmail.split("@")[0] || "Tapy User";
  let username =
    fallbackUsername ||
    fallbackEmail
      .split("@")[0]
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_");
  let avatarUrl: string | undefined = fallbackAvatarUrl || undefined;
  let createdAt = Date.now();

  if (client) {
    try {
      const { data: profile } = await client
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (profile) {
        displayName = profile.display_name || displayName;
        username = profile.username || username;
        avatarUrl = profile.avatar_url || avatarUrl;
        createdAt = profile.created_at
          ? new Date(profile.created_at).getTime()
          : createdAt;
      }
    } catch {
      // Offline fallback
    }
  }

  commitAuthUser({
    id: userId,
    name: displayName,
    displayName,
    username,
    email: fallbackEmail,
    avatarUrl,
    initials: computeUserInitials(displayName),
    provider,
    createdAt,
    passkeys: cachedAuthUser?.passkeys || [],
  });
}

export function hydrateAuthOnce(): void {
  if (hasHydratedAuth || typeof window === "undefined") return;
  hasHydratedAuth = true;
  // 1.0 is local-only: never restore a session, never touch Supabase.
  if (!accountsEnabled) {
    cachedAuthUser = null;
    authListeners.forEach((listener) => listener());
    return;
  }
  const raw = window.localStorage.getItem(STORAGE_KEY_AUTH_USER);
  cachedAuthUser = raw ? parseStoredUser(raw) : null;
  if (cachedAuthUser && !isUuid(cachedAuthUser.id)) {
    window.localStorage.removeItem(STORAGE_KEY_AUTH_USER);
    cachedAuthUser = null;
  }
  authListeners.forEach((listener) => listener());

  const client = getSupabaseClient();
  if (client) {
    const handleSessionUser = (user: {
      id: string;
      email?: string;
      user_metadata?: Record<string, unknown>;
      app_metadata?: Record<string, unknown>;
    }): void => {
      const meta = user.user_metadata || {};
      const name =
        (meta.full_name as string) ||
        (meta.name as string) ||
        (meta.display_name as string);
      const username = meta.username as string;
      const avatar = (meta.avatar_url as string) || (meta.picture as string);
      const provider =
        (user.app_metadata?.provider as AuthProviderType) || "email";

      void syncProfileFromSupabase(
        user.id,
        user.email || "",
        name,
        username,
        provider,
        avatar
      );
    };

    void client.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        handleSessionUser(session.user);
      }
    });

    client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        commitAuthUser(null);
      } else if (session?.user) {
        handleSessionUser(session.user);
      }
    });
  }
}

export function subscribeToAuth(listener: () => void): () => void {
  authListeners.add(listener);
  if (!hasHydratedAuth && typeof window !== "undefined") {
    window.queueMicrotask(hydrateAuthOnce);
  }
  return () => {
    authListeners.delete(listener);
  };
}

export function getClientAuthSnapshot(): TapyUserProfile | null {
  return cachedAuthUser;
}

export function getServerAuthSnapshot(): TapyUserProfile | null {
  return null;
}
