"use client";

import { useSyncExternalStore } from "react";
import {
  getClientAuthSnapshot,
  getServerAuthSnapshot,
  subscribeToAuth,
} from "./auth-state";
import { TapyUserProfile } from "./auth-types";

export * from "./auth-types";
export * from "./auth-state";
export * from "./auth-actions";
export * from "./auth-oauth";
export * from "./auth-passkeys";

export function useAuth(): {
  readonly user: TapyUserProfile | null;
  readonly isAuthenticated: boolean;
} {
  const user = useSyncExternalStore(
    subscribeToAuth,
    getClientAuthSnapshot,
    getServerAuthSnapshot
  );
  return { user, isAuthenticated: user !== null };
}
