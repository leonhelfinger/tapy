"use client";

import * as React from "react";
import { Separator } from "@/components/ui/separator";
import { TranslateFn } from "@/lib/i18n";
import {
  AnswerClickSetting,
  OnLaunchSetting,
  SortSheetsSetting,
  TapySettings,
  updateSettings,
  useT,
} from "@/lib/settings-store";
import {
  SelectOptionEntry,
  SettingsGroupSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";

export function buildOnLaunchOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<OnLaunchSetting>> {
  return [
    { value: "last-sheet", label: t("settings.behavior.launchLastSheet") },
    { value: "new-sheet", label: t("settings.behavior.launchNewSheet") },
    { value: "sheet-list", label: t("settings.behavior.launchSheetList") },
  ];
}

export function buildSortSheetsOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<SortSheetsSetting>> {
  return [
    { value: "updated", label: t("settings.behavior.sortUpdated") },
    { value: "title", label: t("settings.behavior.sortTitle") },
    { value: "manual", label: t("settings.behavior.sortManual") },
  ];
}

export function buildAnswerClickOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<AnswerClickSetting>> {
  return [
    { value: "copy", label: t("settings.behavior.answerClickCopy") },
    {
      value: "insert-reference",
      label: t("settings.behavior.answerClickReference"),
    },
    { value: "nothing", label: t("settings.behavior.answerClickNothing") },
  ];
}

export function EditingSettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  return (
    <div className="flex flex-col gap-5">
      <SettingsGroupSection heading={t("settings.editing.smartTypingHeading")}>
        <SettingsSwitchRow
          title={t("settings.editing.padOperatorsTitle")}
          description={t("settings.editing.padOperatorsDescription")}
          checked={settings.padOperators}
          onCheckedChange={(checked) =>
            updateSettings({ padOperators: checked })
          }
        />
        <Separator />
        <SettingsSwitchRow
          title={t("settings.editing.replaceTimesTitle")}
          description={t("settings.editing.replaceTimesDescription")}
          checked={settings.replaceMultiplicationWithTimes}
          onCheckedChange={(checked) =>
            updateSettings({ replaceMultiplicationWithTimes: checked })
          }
        />
        <Separator />
        <SettingsSwitchRow
          title={t("settings.editing.quickOperatorsTitle")}
          description={t("settings.editing.quickOperatorsDescription")}
          checked={settings.useQuickOperators}
          onCheckedChange={(checked) =>
            updateSettings({ useQuickOperators: checked })
          }
        />
        <Separator />
        <SettingsSwitchRow
          title={t("settings.editing.closingParenTitle")}
          description={t("settings.editing.closingParenDescription")}
          checked={settings.insertClosingParenthesis}
          onCheckedChange={(checked) =>
            updateSettings({ insertClosingParenthesis: checked })
          }
        />
      </SettingsGroupSection>
    </div>
  );
}

export function BehaviorSettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  const onLaunchOptions = React.useMemo(() => buildOnLaunchOptions(t), [t]);
  const sortSheetsOptions = React.useMemo(() => buildSortSheetsOptions(t), [t]);
  const answerClickOptions = React.useMemo(
    () => buildAnswerClickOptions(t),
    [t]
  );

  return (
    <div className="flex flex-col gap-5">
      <SettingsGroupSection
        heading={t("settings.behavior.workspaceSheetsHeading")}
      >
        <SettingsSelectRow
          title={t("settings.behavior.onLaunchTitle")}
          description={t("settings.behavior.onLaunchDescription")}
          value={settings.onLaunchBehavior}
          options={onLaunchOptions}
          onValueChange={(val) => updateSettings({ onLaunchBehavior: val })}
        />
        <Separator />
        <SettingsSelectRow
          title={t("settings.behavior.sortSheetsByTitle")}
          description={t("settings.behavior.sortSheetsByDescription")}
          value={settings.sortSheetsBy}
          options={sortSheetsOptions}
          onValueChange={(val) => updateSettings({ sortSheetsBy: val })}
        />
      </SettingsGroupSection>
      <SettingsGroupSection
        heading={t("settings.behavior.resultsColumnHeading")}
      >
        <SettingsSwitchRow
          title={t("settings.behavior.floatingTotalTitle")}
          description={t("settings.behavior.floatingTotalDescription")}
          checked={settings.showFloatingTotal}
          onCheckedChange={(checked) =>
            updateSettings({ showFloatingTotal: checked })
          }
        />
        <Separator />
        <SettingsSelectRow
          title={t("settings.behavior.answerClickTitle")}
          description={t("settings.behavior.answerClickDescription")}
          value={settings.answerClickAction}
          options={answerClickOptions}
          onValueChange={(val) => updateSettings({ answerClickAction: val })}
        />
      </SettingsGroupSection>
    </div>
  );
}
