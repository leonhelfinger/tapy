import * as React from "react";
import { accountsEnabled } from "@/lib/features";
import {
  BanknoteIcon,
  ClockIcon,
  DollarSignIcon,
  EqualIcon,
  HashIcon,
  InfoIcon,
  PaletteIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  StoreIcon,
  TypeIcon,
} from "lucide-react";
import { SettingsTranslationPath, TranslateFn } from "@/lib/i18n";

export type SettingsTabId =
  | "profile"
  | "general"
  | "editing"
  | "styling"
  | "behavior"
  | "variables"
  | "numbers"
  | "dates-times"
  | "money"
  | "currencies"
  | "store"
  | "about";

export interface SettingsNavItem {
  readonly id: SettingsTabId;
  readonly labelPath: SettingsTranslationPath;
  readonly icon: React.ComponentType<{ readonly className?: string }>;
  readonly iconBgClass: string;
}

export interface SettingsNavGroup {
  readonly groupLabelPath: SettingsTranslationPath;
  readonly items: ReadonlyArray<SettingsNavItem>;
}

export const SETTINGS_NAV_GROUPS: ReadonlyArray<SettingsNavGroup> = [
  {
    groupLabelPath: "settings.nav.groupPreferences",
    items: [
      {
        id: "general",
        labelPath: "settings.nav.general",
        icon: SettingsIcon,
        iconBgClass: "bg-icon-blue",
      },
      {
        id: "editing",
        labelPath: "settings.nav.editing",
        icon: TypeIcon,
        iconBgClass: "bg-icon-sky",
      },
      {
        id: "styling",
        labelPath: "settings.nav.styling",
        icon: PaletteIcon,
        iconBgClass: "bg-icon-sky",
      },
      {
        id: "behavior",
        labelPath: "settings.nav.behavior",
        icon: SlidersHorizontalIcon,
        iconBgClass: "bg-icon-teal",
      },
      {
        id: "variables",
        labelPath: "settings.nav.variables",
        icon: EqualIcon,
        iconBgClass: "bg-icon-teal",
      },
    ],
  },
  {
    groupLabelPath: "settings.nav.groupFormatting",
    items: [
      {
        id: "numbers",
        labelPath: "settings.nav.numbers",
        icon: HashIcon,
        iconBgClass: "bg-icon-pink",
      },
      {
        id: "dates-times",
        labelPath: "settings.nav.datesTimes",
        icon: ClockIcon,
        iconBgClass: "bg-icon-pink",
      },
      {
        id: "money",
        labelPath: "settings.nav.money",
        icon: DollarSignIcon,
        iconBgClass: "bg-icon-purple",
      },
    ],
  },
  {
    groupLabelPath: "settings.nav.groupDataSources",
    items: [
      {
        id: "currencies",
        labelPath: "settings.nav.currencies",
        icon: BanknoteIcon,
        iconBgClass: "bg-icon-orange",
      },
    ],
  },
  {
    groupLabelPath: "settings.nav.groupTapy",
    items: [
      {
        id: "store",
        labelPath: "settings.nav.store",
        icon: StoreIcon,
        iconBgClass: "bg-icon-gray",
      },
      {
        id: "about",
        labelPath: "settings.nav.about",
        icon: InfoIcon,
        iconBgClass: "bg-icon-gray",
      },
    ],
  },
];

/**
 * 1.0 ships without accounts, so the profile tab must not be reachable.
 */
export function resolveSettingsTab(tabId: SettingsTabId): SettingsTabId {
  if (tabId === "profile" && !accountsEnabled) return "general";
  return tabId;
}

export function findSettingsNavLabel(
  tabId: SettingsTabId,
  t: TranslateFn
): string {
  if (tabId === "profile") {
    return "Apple Account & Profil";
  }
  for (const group of SETTINGS_NAV_GROUPS) {
    const matched = group.items.find((item) => item.id === tabId);
    if (matched) return t(matched.labelPath);
  }
  return t("settings.nav.general");
}
