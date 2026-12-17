"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { formatCalculatedValue } from "@/engine";
import { TranslateFn } from "@/lib/i18n";
import {
  TapySettings,
  TimeFormatSetting,
  TimeUnitStyleSetting,
  updateSettings,
  useT,
} from "@/lib/settings-store";
import { NumberFormatLocale } from "@/types/formatting";
import {
  SelectOptionEntry,
  SettingsGroupSection,
  SettingsSelectRow,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";
import {
  MoneySettingsPage,
  buildFormattingFromSettings,
} from "@/components/settings/money-units-pages";

export { MoneySettingsPage, buildFormattingFromSettings };

function buildNumberLocaleOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<NumberFormatLocale>> {
  return [
    { value: "de-DE", label: t("settings.numbers.numberLocaleDe") },
    { value: "en-US", label: t("settings.numbers.numberLocaleEn") },
    { value: "de-CH", label: t("settings.numbers.numberLocaleCh") },
  ];
}

function buildTimeFormatOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<TimeFormatSetting>> {
  return [
    { value: "24h", label: t("settings.datesTimes.timeFormat24h") },
    { value: "12h", label: t("settings.datesTimes.timeFormat12h") },
  ];
}

function buildTimeUnitOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<TimeUnitStyleSetting>> {
  return [
    { value: "short", label: t("settings.datesTimes.timeUnitShort") },
    { value: "full", label: t("settings.datesTimes.timeUnitFull") },
  ];
}

export function NumbersSettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  const localeOptions = React.useMemo(() => buildNumberLocaleOptions(t), [t]);
  const formatting = buildFormattingFromSettings(settings);
  const samplePreview = formatCalculatedValue(
    123456.789123,
    undefined,
    formatting
  );
  const handleSliderChange = (nextValue: number | readonly number[]): void => {
    const numeric = Array.isArray(nextValue) ? nextValue[0] : nextValue;
    if (typeof numeric === "number") updateSettings({ decimalPlaces: numeric });
  };
  return (
    <div className="flex flex-col gap-5">
      <SettingsGroupSection heading={t("settings.numbers.numberFormatHeading")}>
        <SettingsSelectRow
          title={t("settings.numbers.numberFormattingTitle")}
          description={t("settings.numbers.numberFormattingDescription")}
          value={settings.numberFormatLocale}
          options={localeOptions}
          onValueChange={(val) => updateSettings({ numberFormatLocale: val })}
        />
        <Separator />
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-ui font-medium text-foreground">
              {t("settings.numbers.decimalPlacesLabel")} (
              {settings.decimalPlaces} {t("settings.numbers.decimalPlacesUnit")}
              )
            </span>
            <Badge variant="secondary">
              {t("settings.numbers.previewBadgeLabel")}: {samplePreview}
            </Badge>
          </div>
          <Slider
            min={0}
            max={10}
            step={1}
            value={[settings.decimalPlaces]}
            onValueChange={handleSliderChange}
          />
        </div>
        <Separator />
        <SettingsSwitchRow
          title={t("settings.numbers.thousandsSeparatorTitle")}
          description={t("settings.numbers.thousandsSeparatorDescription")}
          checked={settings.thousandsSeparator}
          onCheckedChange={(checked) =>
            updateSettings({ thousandsSeparator: checked })
          }
        />
        <Separator />
        <SettingsSwitchRow
          title={t("settings.numbers.largeNumbersNotationTitle")}
          description={t("settings.numbers.largeNumbersNotationDescription")}
          checked={settings.notationForLargeNumbers}
          onCheckedChange={(checked) =>
            updateSettings({ notationForLargeNumbers: checked })
          }
        />
      </SettingsGroupSection>
    </div>
  );
}

export function DatesTimesSettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  const timeFormatOptions = React.useMemo(() => buildTimeFormatOptions(t), [t]);
  const timeUnitOptions = React.useMemo(() => buildTimeUnitOptions(t), [t]);
  const handleWorkHoursChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ): void => {
    const parsed = Number.parseFloat(event.target.value);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 24) {
      updateSettings({ hoursPerWorkday: parsed });
    }
  };
  return (
    <div className="flex flex-col gap-5">
      <SettingsGroupSection
        heading={t("settings.datesTimes.clockDurationHeading")}
      >
        <SettingsSelectRow
          title={t("settings.datesTimes.timeFormatTitle")}
          description={t("settings.datesTimes.timeFormatDescription")}
          value={settings.timeFormat}
          options={timeFormatOptions}
          onValueChange={(val) => updateSettings({ timeFormat: val })}
        />
        <Separator />
        <SettingsSelectRow
          title={t("settings.datesTimes.timeUnitStyleTitle")}
          description={t("settings.datesTimes.timeUnitStyleDescription")}
          value={settings.timeUnitStyle}
          options={timeUnitOptions}
          onValueChange={(val) => updateSettings({ timeUnitStyle: val })}
        />
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-ui font-medium text-foreground">
              {t("settings.datesTimes.workingHoursTitle")}
            </span>
            <span className="text-ui text-muted-foreground">
              {t("settings.datesTimes.workingHoursDescription")}
            </span>
          </div>
          <div className="w-24">
            <Input
              type="number"
              min={1}
              max={24}
              step={0.5}
              value={settings.hoursPerWorkday}
              onChange={handleWorkHoursChange}
              aria-label={t("settings.datesTimes.workingHoursTitle")}
            />
          </div>
        </div>
      </SettingsGroupSection>
    </div>
  );
}
