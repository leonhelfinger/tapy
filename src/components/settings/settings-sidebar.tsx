"use client";

import * as React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/lib/auth/auth-store";
import { accountsEnabled } from "@/lib/features";
import { TranslateFn } from "@/lib/i18n";
import { useSettings } from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import {
  SETTINGS_NAV_GROUPS,
  SettingsNavItem,
  SettingsTabId,
} from "@/components/settings/settings-nav-config";

export function SettingsSidebarItemButton({
  item,
  label,
  isActive,
  onSelect,
}: {
  readonly item: SettingsNavItem;
  readonly label: string;
  readonly isActive: boolean;
  readonly onSelect: (tabId: SettingsTabId) => void;
}): React.JSX.Element {
  const IconComp = item.icon;
  return (
    <button
      type="button"
      onClick={() => onSelect(item.id)}
      className={cn(
        "flex h-(--height-sidebar-row) w-full items-center gap-2.5 rounded-md px-2.5 text-start text-ui tracking-tight transition-colors cursor-pointer",
        isActive
          ? "bg-surface-selected-overlay font-medium text-foreground"
          : "text-muted-foreground hover:bg-surface-hover"
      )}
    >
      <IconComp
        className={cn(
          "size-4 shrink-0 transition-colors",
          isActive ? "text-foreground" : "text-muted-foreground"
        )}
      />
      <span className="truncate">{label}</span>
    </button>
  );
}

export function SettingsLeftSidebar({
  activeTab,
  t,
  onSelectTab,
}: {
  readonly activeTab: SettingsTabId;
  readonly t: TranslateFn;
  readonly onSelectTab: (tabId: SettingsTabId) => void;
}): React.JSX.Element {
  const { user } = useAuth();
  const settings = useSettings();
  const isEnglish = settings.language === "en";

  return (
    <aside className="hidden w-56 shrink-0 flex-col justify-between border-e border-hairline bg-chip-surface p-3 sm:flex">
      {accountsEnabled && (
        <button
          type="button"
          onClick={() => onSelectTab("profile")}
          className={cn(
            "mb-3 flex w-full items-center gap-2.5 rounded-md border p-2 text-start transition-all cursor-pointer",
            activeTab === "profile"
              ? "border-primary/40 bg-surface-selected text-foreground "
              : "border-hairline bg-background/60 hover:bg-surface-hover text-foreground"
          )}
        >
          <Avatar size="sm">
            <AvatarFallback>{user ? user.initials : "GT"}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-ui font-medium text-foreground">
              {user
                ? user.displayName || user.name
                : isEnglish
                  ? "Guest Account"
                  : "Gast-Konto"}
            </span>
            <span className="truncate text-ui text-muted-foreground">
              {user
                ? `@${user.username}`
                : isEnglish
                  ? "Sign in to sync"
                  : "Tapy ID & Cloud"}
            </span>
          </div>
        </button>
      )}
      <ScrollArea className="min-h-0 flex-1 no-scrollbar">
        <nav
          aria-label={t("settings.dialog.categoriesAriaLabel")}
          className="flex flex-col gap-2.5 pe-1 pb-4"
        >
          {SETTINGS_NAV_GROUPS.map((group) => (
            <div key={group.groupLabelPath} className="flex flex-col gap-0.5">
              <span className="px-2 pb-1 text-meta font-medium uppercase tracking-[0.04em] text-muted-foreground/80">
                {t(group.groupLabelPath)}
              </span>
              {group.items.map((navItem) => (
                <SettingsSidebarItemButton
                  key={navItem.id}
                  item={navItem}
                  label={t(navItem.labelPath)}
                  isActive={activeTab === navItem.id}
                  onSelect={onSelectTab}
                />
              ))}
            </div>
          ))}
        </nav>
      </ScrollArea>
    </aside>
  );
}
