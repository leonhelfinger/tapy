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
 * Cloud-Sync (accounts) is not part of Tapy 1.x. While accounts are disabled
 * this section stays absent: the Notebook section below reports the current
 * folder/browser sync state instead of a contradictory "stays on this device"
 * paragraph.
 */
export function CloudSyncSettingsSection(props: {
  readonly settings: TapySettings;
  readonly t: TranslateFn;
}): React.JSX.Element {
  if (!accountsEnabled) {
    return <></>;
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
