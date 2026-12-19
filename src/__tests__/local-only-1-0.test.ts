import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => {
    throw new Error("createClient must not run in a local-only 1.0 build");
  }),
}));

import { createClient } from "@supabase/supabase-js";
import { HeaderRightActions } from "@/components/header";
import { SettingsLeftSidebar } from "@/components/settings/settings-sidebar";
import { resolveSettingsTab } from "@/components/settings/settings-nav-config";
import { shouldSyncWithCloud } from "@/hooks/sheets/sheets-cloud-sync";
import { accountsEnabled, liveDataEnabled } from "@/lib/features";
import type { TranslateFn } from "@/lib/i18n";
import {
  fetchUserSheetsFromSupabase,
  getSupabaseClient,
  isSupabaseConfigured,
  syncSheetsToSupabase,
} from "@/lib/supabase";

const USER_ID = "11111111-1111-4111-a111-111111111111";
const TRANSLATE_KEY: TranslateFn = (key) => key;

describe("Tapy 1.0 local-only build", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.NEXT_PUBLIC_ACCOUNTS;
  });

  it("keeps accounts and live data off by default", () => {
    expect(accountsEnabled).toBe(false);
    expect(liveDataEnabled).toBe(false);
  });

  it("never creates a Supabase client, even when the environment is configured", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-publishable-key";

    expect(isSupabaseConfigured()).toBe(true);
    expect(getSupabaseClient()).toBeNull();
    expect(vi.mocked(createClient)).not.toHaveBeenCalled();
  });

  it("does not start a sync path without accounts", async () => {
    expect(shouldSyncWithCloud(true, true)).toBe(false);
    await expect(syncSheetsToSupabase(USER_ID, [])).resolves.toBe(false);
    await expect(fetchUserSheetsFromSupabase(USER_ID)).resolves.toBeNull();
    expect(vi.mocked(createClient)).not.toHaveBeenCalled();
  });

  it("has no profile tab in the 1.0 settings", () => {
    expect(resolveSettingsTab("profile")).toBe("general");
    expect(resolveSettingsTab("general")).toBe("general");
  });

  it("renders no share or copy-link controls in the sheet header", () => {
    const noop = (): void => undefined;
    const markup = renderToStaticMarkup(
      createElement(HeaderRightActions, {
        sheet: { id: "sheet-1", title: "Sheet", content: "", updatedAt: 0 },
        onOpenShare: noop,
        onOpenHistory: noop,
        onToggleFavorite: noop,
        onToggleLock: noop,
        onToggleOffline: noop,
        onDuplicate: noop,
        onMoveToFolder: noop,
        onDeleteSheet: noop,
      })
    );

    expect(markup).not.toContain("Teilen");
    expect(markup).not.toContain("Share");
    expect(markup).not.toContain("Zwischenablage");
  });

  it("guards the share and copy-link shortcuts behind the accounts flag", () => {
    const shortcuts = readFileSync(
      join(process.cwd(), "src/hooks/use-page-shortcuts.ts"),
      "utf8"
    );
    expect(shortcuts).toContain("accountsEnabled && onOpenShareModal");
    expect(shortcuts).toMatch(
      /accountsEnabled &&\s*isModifier &&\s*e\.key\.toLowerCase\(\) === "l"/
    );
  });

  it("guards the command-search copy-link action behind the accounts flag", () => {
    const commandSearch = readFileSync(
      join(process.cwd(), "src/components/command-search-host.tsx"),
      "utf8"
    );
    expect(commandSearch).toContain("if (!accountsEnabled) return;");
  });

  it("renders no copy-link item in the workspace header when accounts are disabled", () => {
    const markup = renderToStaticMarkup(
      createElement(HeaderRightActions, {
        sheet: { id: "sheet-1", title: "Sheet", content: "", updatedAt: 0 },
        onOpenShare: () => undefined,
        onOpenHistory: () => undefined,
        onToggleFavorite: () => undefined,
        onToggleLock: () => undefined,
        onToggleOffline: () => undefined,
        onDuplicate: () => undefined,
        onMoveToFolder: () => undefined,
        onDeleteSheet: () => undefined,
      })
    );

    expect(markup).not.toContain("Link kopieren");
    expect(markup).not.toContain("Copy link");
    expect(markup).not.toContain("⌘L");
    expect(markup).not.toContain("Teilen");

    const menu = readFileSync(
      join(process.cwd(), "src/components/sheet-actions-menu.tsx"),
      "utf8"
    );
    expect(menu).toMatch(/accountsEnabled && matches\(labels\.copyLink\)/);
  });

  it("renders the settings sidebar without a profile or cloud entry", () => {
    const markup = renderToStaticMarkup(
      createElement(SettingsLeftSidebar, {
        activeTab: "general",
        t: TRANSLATE_KEY,
        onSelectTab: () => undefined,
      })
    );

    expect(markup).not.toContain("Gast-Konto");
    expect(markup).not.toContain("Tapy ID & Cloud");
    expect(markup).not.toContain("Sign in to sync");
  });
});
