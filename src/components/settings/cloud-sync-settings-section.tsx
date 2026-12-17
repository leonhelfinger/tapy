"use client";

import * as React from "react";
import {
  SettingsGroupSection,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";
import { accountsEnabled } from "@/lib/features";
import { TranslateFn } from "@/lib/i18n";
import { TapySettings, updateSettings } from "@/lib/settings-store";

/**
 * Cloud-Sync ist in Tapy 1.0 nicht enthalten: dann steht hier nur ein ehrlicher
 * Hinweis statt eines wirkungslosen Schalters.
 */
export function CloudSyncSettingsSection(props: {
  readonly settings: TapySettings;
  readonly t: TranslateFn;
}): React.JSX.Element {
  if (!accountsEnabled) {
    return (
      <p className="rounded-md border border-border bg-chip-surface px-3 py-2 text-ui text-muted-foreground">
        {props.settings.language === "en"
          ? "Cloud sync is not part of Tapy 1.0; sheets stay on this device."
          : "Cloud-Sync ist nicht Teil von Tapy 1.0; Sheets bleiben auf diesem Gerät."}
      </p>
    );
  }

  return (
    <SettingsGroupSection>
      <SettingsSwitchRow
        title={props.t("settings.general.syncTitle")}
        description={props.t("settings.general.syncDescription")}
        checked={props.settings.syncAcrossDevices}
        onCheckedChange={(checked) =>
          updateSettings({ syncAcrossDevices: checked })
        }
      />
    </SettingsGroupSection>
  );
}
