"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { LaptopIcon, MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SettingsTranslationPath, TranslateFn } from "@/lib/i18n";
import {
  AnswerAlignmentSetting,
  FontSizeSetting,
  LineSpacingSetting,
  TapySettings,
  ThemeSetting,
  updateSettings,
  useT,
} from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import {
  SettingsGroupSection,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";
import {
  SYNTAX_COLOR_IDS,
  SyntaxColorDropdownRow,
  SyntaxColorsSection,
  getSyntaxColorLabel,
} from "@/components/settings/syntax-colors-section";
import { VariablesSettingsPage } from "@/components/settings/variables-settings-page";

export {
  VariablesSettingsPage,
  SyntaxColorsSection,
  SyntaxColorDropdownRow,
  SYNTAX_COLOR_IDS,
  getSyntaxColorLabel,
};

interface ThemeCardOption {
  readonly value: ThemeSetting;
  readonly labelPath: SettingsTranslationPath;
  readonly icon: React.ComponentType<{ readonly className?: string }>;
}

const THEME_CARD_OPTIONS: ReadonlyArray<ThemeCardOption> = [
  {
    value: "system",
    labelPath: "settings.styling.themeSystem",
    icon: LaptopIcon,
  },
  {
    value: "light",
    labelPath: "settings.styling.themeLight",
    icon: SunIcon,
  },
  {
    value: "dark",
    labelPath: "settings.styling.themeDark",
    icon: MoonIcon,
  },
];

function ThemeSelectionGrid({
  currentTheme,
  t,
}: {
  readonly currentTheme: ThemeSetting;
  readonly t: TranslateFn;
}): React.JSX.Element {
  const { setTheme } = useTheme();

  const handleSelectTheme = (nextTheme: ThemeSetting): void => {
    updateSettings({ theme: nextTheme });
    setTheme(nextTheme);
  };

  return (
    <div className="grid grid-cols-3 gap-3">
      {THEME_CARD_OPTIONS.map((item) => {
        const IconComp = item.icon;
        const isSelected = currentTheme === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => handleSelectTheme(item.value)}
            className={cn(
              "rounded-md text-start transition-all",
              isSelected && "ring-2 ring-primary"
            )}
          >
            <Card size="sm">
              <CardContent className="flex flex-col items-center gap-2 py-1">
                <div className="flex size-9 items-center justify-center rounded-md bg-muted text-foreground">
                  <IconComp className="size-4" />
                </div>
                <span className="text-ui font-medium text-foreground">
                  {t(item.labelPath)}
                </span>
              </CardContent>
            </Card>
          </button>
        );
      })}
    </div>
  );
}

function FontAndSpacingControls({
  settings,
  t,
}: {
  readonly settings: TapySettings;
  readonly t: TranslateFn;
}): React.JSX.Element {
  const fontSizes: ReadonlyArray<{
    readonly size: FontSizeSetting;
    readonly label: string;
  }> = [
    { size: 12, label: t("settings.styling.fontSizeSmall") },
    { size: 14, label: t("settings.styling.fontSizeMedium") },
    { size: 16, label: t("settings.styling.fontSizeLarge") },
  ];
  const spacings: ReadonlyArray<{
    readonly mode: LineSpacingSetting;
    readonly label: string;
  }> = [
    { mode: "compact", label: t("settings.styling.spacingCompact") },
    { mode: "regular", label: t("settings.styling.spacingRegular") },
    { mode: "large", label: t("settings.styling.spacingLarge") },
  ];
  return (
    <SettingsGroupSection heading={t("settings.styling.typographyHeading")}>
      <div className="flex items-center justify-between gap-4">
        <span className="text-ui font-medium text-foreground">
          {t("settings.styling.fontSizeLabel")}
        </span>
        <div className="flex items-center gap-1.5">
          {fontSizes.map((entry) => (
            <Button
              key={entry.size}
              size="sm"
              variant={settings.fontSize === entry.size ? "default" : "outline"}
              onClick={() => updateSettings({ fontSize: entry.size })}
            >
              {entry.label}
            </Button>
          ))}
        </div>
      </div>
      <Separator />
      <div className="flex items-center justify-between gap-4">
        <span className="text-ui font-medium text-foreground">
          {t("settings.styling.lineSpacingLabel")}
        </span>
        <div className="flex items-center gap-1.5">
          {spacings.map((entry) => (
            <Button
              key={entry.mode}
              size="sm"
              variant={
                settings.lineSpacing === entry.mode ? "default" : "outline"
              }
              onClick={() => updateSettings({ lineSpacing: entry.mode })}
            >
              {entry.label}
            </Button>
          ))}
        </div>
      </div>
    </SettingsGroupSection>
  );
}

export function StylingSettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="px-1 text-ui font-medium tracking-tight text-foreground">
          {t("settings.styling.appearanceHeading")}
        </h3>
        <ThemeSelectionGrid currentTheme={settings.theme} t={t} />
      </div>
      <SyntaxColorsSection syntaxColors={settings.syntaxColors} t={t} />
      <FontAndSpacingControls settings={settings} t={t} />
      <SettingsGroupSection heading={t("settings.styling.layoutHeading")}>
        <SettingsSwitchRow
          title={t("settings.styling.showLineNumbersTitle")}
          description={t("settings.styling.showLineNumbersDescription")}
          checked={settings.showLineNumbers}
          onCheckedChange={(checked) =>
            updateSettings({ showLineNumbers: checked })
          }
        />
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <span className="text-ui font-medium text-foreground">
            {t("settings.styling.answerAlignmentLabel")}
          </span>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            value={[settings.answerAlignment]}
            onValueChange={(vals) => {
              if (vals[0])
                updateSettings({
                  answerAlignment: vals[0] as AnswerAlignmentSetting,
                });
            }}
          >
            <ToggleGroupItem value="left">
              {t("settings.styling.alignLeft")}
            </ToggleGroupItem>
            <ToggleGroupItem value="right">
              {t("settings.styling.alignRight")}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      </SettingsGroupSection>
    </div>
  );
}
