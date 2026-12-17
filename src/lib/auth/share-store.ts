"use client";

import { useMemo, useSyncExternalStore } from "react";
import { computeUserInitials, useAuth } from "@/lib/auth/auth-store";
import { accountsEnabled } from "@/lib/features";
import { ShareAccessScope, SharePermissionLevel } from "@/lib/supabase";

export interface SheetCollaborator {
  readonly id: string;
  readonly sheetId: string;
  readonly name: string;
  readonly email: string;
  readonly initials: string;
  readonly role: SharePermissionLevel;
  readonly message?: string;
  readonly isOwner?: boolean;
  readonly addedAt: number;
}

export interface SheetLinkSettings {
  readonly accessScope: ShareAccessScope;
  readonly linkRole: SharePermissionLevel;
}

interface StoredShareState {
  readonly collaborators: ReadonlyArray<SheetCollaborator>;
  readonly linkSettingsBySheet: Readonly<Record<string, SheetLinkSettings>>;
}

const STORAGE_KEY_SHARES = "tapy.shares.v1";

const DEFAULT_SHARE_STATE: StoredShareState = {
  collaborators: [],
  linkSettingsBySheet: {},
};

let cachedShareState: StoredShareState = DEFAULT_SHARE_STATE;
let hasHydratedShares = false;
const shareListeners = new Set<() => void>();

function parseStoredShares(rawJson: string): StoredShareState {
  // 1.0 is local-only: never revive stored collaborators from a 1.1 build.
  if (!accountsEnabled) return DEFAULT_SHARE_STATE;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== "object" || parsed === null) {
      return DEFAULT_SHARE_STATE;
    }
    const record = parsed as Partial<StoredShareState>;
    return {
      collaborators: Array.isArray(record.collaborators)
        ? record.collaborators
        : [],
      linkSettingsBySheet:
        typeof record.linkSettingsBySheet === "object" &&
        record.linkSettingsBySheet !== null
          ? record.linkSettingsBySheet
          : {},
    };
  } catch {
    return DEFAULT_SHARE_STATE;
  }
}

function hydrateSharesOnce(): void {
  if (hasHydratedShares || typeof window === "undefined") return;
  hasHydratedShares = true;
  const raw = window.localStorage.getItem(STORAGE_KEY_SHARES);
  cachedShareState = raw ? parseStoredShares(raw) : DEFAULT_SHARE_STATE;
  shareListeners.forEach((listener) => listener());
}

function commitShareState(nextState: StoredShareState): void {
  cachedShareState = nextState;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY_SHARES, JSON.stringify(nextState));
  }
  shareListeners.forEach((listener) => listener());
}

function subscribeToShares(listener: () => void): () => void {
  shareListeners.add(listener);
  if (!hasHydratedShares && typeof window !== "undefined") {
    window.queueMicrotask(hydrateSharesOnce);
  }
  return () => {
    shareListeners.delete(listener);
  };
}

export function getClientShareSnapshot(): StoredShareState {
  return cachedShareState;
}

function getServerShareSnapshot(): StoredShareState {
  return DEFAULT_SHARE_STATE;
}

export function inviteSheetCollaborator(params: {
  readonly sheetId: string;
  readonly identifier: string;
  readonly role: SharePermissionLevel;
  readonly message?: string;
}): void {
  const trimmed = params.identifier.trim();
  if (!trimmed) return;
  const isEmail = trimmed.includes("@");
  const email = isEmail
    ? trimmed.toLowerCase()
    : `${trimmed.toLowerCase().replace(/\s+/g, ".")}@gettapy.com`;
  const name = isEmail ? trimmed.split("@")[0] : trimmed;
  const displayName = name.charAt(0).toUpperCase() + name.slice(1);
  const nextEntry: SheetCollaborator = {
    id: `collab-${Date.now()}`,
    sheetId: params.sheetId,
    name: displayName,
    email,
    initials: computeUserInitials(displayName),
    role: params.role,
    message: params.message?.trim() || undefined,
    addedAt: Date.now(),
  };
  const filtered = cachedShareState.collaborators.filter(
    (c) => !(c.sheetId === params.sheetId && c.email === email)
  );
  commitShareState({
    ...cachedShareState,
    collaborators: [...filtered, nextEntry],
  });
}

export function updateCollaboratorPermission(
  collaboratorId: string,
  nextRole: SharePermissionLevel
): void {
  const updated = cachedShareState.collaborators.map((collab) =>
    collab.id === collaboratorId ? { ...collab, role: nextRole } : collab
  );
  commitShareState({ ...cachedShareState, collaborators: updated });
}

export function removeSheetCollaborator(collaboratorId: string): void {
  const filtered = cachedShareState.collaborators.filter(
    (collab) => collab.id !== collaboratorId || collab.isOwner
  );
  commitShareState({ ...cachedShareState, collaborators: filtered });
}

export function updateSheetLinkSettings(
  sheetId: string,
  partial: Partial<SheetLinkSettings>
): void {
  const existing = cachedShareState.linkSettingsBySheet[sheetId] ?? {
    accessScope: "invited",
    linkRole: "view",
  };
  commitShareState({
    ...cachedShareState,
    linkSettingsBySheet: {
      ...cachedShareState.linkSettingsBySheet,
      [sheetId]: { ...existing, ...partial },
    },
  });
}

export function buildSheetShareUrl(
  sheetId: string,
  settings: SheetLinkSettings
): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://gettapy.com";
  const base = origin.replace(/\/app\/?$/, "");
  return `${base}/app/?sheet=${encodeURIComponent(sheetId)}&access=${settings.accessScope}&role=${settings.linkRole}`;
}

export function useSheetSharing(sheetId: string): {
  readonly collaborators: ReadonlyArray<SheetCollaborator>;
  readonly linkSettings: SheetLinkSettings;
  readonly shareUrl: string;
} {
  const state = useSyncExternalStore(
    subscribeToShares,
    getClientShareSnapshot,
    getServerShareSnapshot
  );
  const { user } = useAuth();
  const collaborators = useMemo(() => {
    if (!accountsEnabled) return [];
    const matching = state.collaborators.filter((c) => c.sheetId === sheetId);
    if (matching.length > 0) return matching;
    if (!user) return [];
    return [
      {
        id: `owner-${sheetId}`,
        sheetId,
        name: user.displayName,
        email: user.email,
        initials: user.initials,
        role: "edit" as const,
        isOwner: true,
        addedAt: user.createdAt,
      },
    ];
  }, [sheetId, state.collaborators, user]);

  const linkSettings = state.linkSettingsBySheet[sheetId] ?? {
    accessScope: "invited",
    linkRole: "view",
  };
  const shareUrl = buildSheetShareUrl(sheetId, linkSettings);

  return { collaborators, linkSettings, shareUrl };
}
