"use client";

import { useSyncExternalStore } from "react";
import { accountsEnabled } from "@/lib/features";

export interface TapyNotification {
  readonly id: string;
  readonly title: string;
  readonly message: string;
  readonly type: "sheet_invite" | "system";
  readonly sheetId?: string;
  readonly sheetTitle?: string;
  readonly senderName?: string;
  readonly read: boolean;
  readonly createdAt: number;
}

const STORAGE_KEY_NOTIFICATIONS = "tapy.notifications.v1";

const DEFAULT_NOTIFICATIONS: ReadonlyArray<TapyNotification> = [];

let cachedNotifications: ReadonlyArray<TapyNotification> =
  DEFAULT_NOTIFICATIONS;
let hasHydrated = false;
const listeners = new Set<() => void>();

function hydrateOnce(): void {
  if (hasHydrated || typeof window === "undefined") return;
  hasHydrated = true;
  // 1.0 is local-only: do not revive demo invitations from an older build.
  if (!accountsEnabled) {
    cachedNotifications = DEFAULT_NOTIFICATIONS;
    return;
  }
  const raw = window.localStorage.getItem(STORAGE_KEY_NOTIFICATIONS);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedNotifications = parsed as TapyNotification[];
      }
    } catch {
      cachedNotifications = DEFAULT_NOTIFICATIONS;
    }
  }
  listeners.forEach((l) => l());
}

function commit(next: ReadonlyArray<TapyNotification>): void {
  cachedNotifications = next;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      STORAGE_KEY_NOTIFICATIONS,
      JSON.stringify(next)
    );
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (!hasHydrated && typeof window !== "undefined") {
    window.queueMicrotask(hydrateOnce);
  }
  return () => {
    listeners.delete(listener);
  };
}

export function markAllNotificationsAsRead(): void {
  const updated = cachedNotifications.map((n) => ({ ...n, read: true }));
  commit(updated);
}

export function dismissNotification(id: string): void {
  const filtered = cachedNotifications.filter((n) => n.id !== id);
  commit(filtered);
}

export function acceptInvitationNotification(id: string): void {
  dismissNotification(id);
}

export function getUnreadNotificationsCount(): number {
  return cachedNotifications.filter((n) => !n.read).length;
}

export function useNotifications(): {
  readonly notifications: ReadonlyArray<TapyNotification>;
  readonly unreadCount: number;
  readonly markAllAsRead: () => void;
  readonly dismiss: (id: string) => void;
  readonly accept: (id: string) => void;
} {
  const notifications = useSyncExternalStore(
    subscribe,
    () => cachedNotifications,
    () => DEFAULT_NOTIFICATIONS
  );
  const unreadCount = notifications.filter((n) => !n.read).length;

  return {
    notifications,
    unreadCount,
    markAllAsRead: markAllNotificationsAsRead,
    dismiss: dismissNotification,
    accept: acceptInvitationNotification,
  };
}
