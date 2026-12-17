"use client";

import * as React from "react";
import { SYNTAX_COLOR_SWATCH_CLASS } from "@/components/editor";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { TranslateFn } from "@/lib/i18n";
import {
  SyntaxColorId,
  SyntaxColorsSettings,
  updateSyntaxColor,
} from "@/lib/settings-store";
import { cn } from "@/lib/utils";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";

export const SYNTAX_COLOR_IDS: ReadonlyArray<SyntaxColorId> = [
  "standard",
  "muted",
  "blue",
  "green",
  "pink",
  "purple",
  "orange",
  "teal",
  "red",
  "yellow",
  "indigo",
  "gray",
];

export function getSyntaxColorLabel(
  colorId: SyntaxColorId,
  t: TranslateFn
): string {
  switch (colorId) {
    case "standard":
      return t("settings.styling.colorStandard");
    case "muted":
      return t("settings.styling.colorMuted");
    case "blue":
      return t("settings.styling.colorBlue");
    case "green":
      return t("settings.styling.colorGreen");
    case "pink":
      return t("settings.styling.colorPink");
    case "purple":
      return t("settings.styling.colorPurple");
    case "orange":
      return t("settings.styling.colorOrange");
    case "teal":
      return t("settings.styling.colorTeal");
    case "red":
      return t("settings.styling.colorRed");
    case "yellow":
      return t("settings.styling.colorYellow");
    case "indigo":
      return t("settings.styling.colorIndigo");
    case "gray":
      return t("settings.styling.colorGray");
  }
}

export function SyntaxColorDropdownRow({
  label,
  value,
  t,
  onColorChange,
}: {
  readonly label: string;
  readonly value: SyntaxColorId;
  readonly t: TranslateFn;
  readonly onColorChange: (nextColor: SyntaxColorId) => void;
}): React.JSX.Element {
  const itemsRecord = React.useMemo(() => {
    const map: Record<string, string> = {};
    for (const colorId of SYNTAX_COLOR_IDS) {
      map[colorId] = getSyntaxColorLabel(colorId, t);
    }
    return map;
  }, [t]);

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-ui font-medium text-foreground">{label}</span>
      <Select
        value={value}
        items={itemsRecord}
        onValueChange={(nextVal) => {
          if (nextVal !== null) onColorChange(nextVal as SyntaxColorId);
        }}
      >
        <SelectTrigger size="sm" aria-label={label}>
          <span
            aria-hidden="true"
            className={cn(
              "size-2.5 shrink-0 rounded-full",
              SYNTAX_COLOR_SWATCH_CLASS[value]
            )}
          />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SYNTAX_COLOR_IDS.map((colorId) => (
            <SelectItem key={colorId} value={colorId}>
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  SYNTAX_COLOR_SWATCH_CLASS[colorId]
                )}
              />
              <span>{getSyntaxColorLabel(colorId, t)}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function SyntaxColorsSection({
  syntaxColors,
  t,
}: {
  readonly syntaxColors: SyntaxColorsSettings;
  readonly t: TranslateFn;
}): React.JSX.Element {
  const rows: ReadonlyArray<{
    readonly key: keyof SyntaxColorsSettings;
    readonly label: string;
  }> = [
    { key: "numbers", label: t("settings.styling.syntaxNumbers") },
    { key: "operators", label: t("settings.styling.syntaxOperators") },
    { key: "variables", label: t("settings.styling.syntaxVariables") },
    { key: "units", label: t("settings.styling.syntaxUnits") },
    { key: "comments", label: t("settings.styling.syntaxComments") },
    { key: "results", label: t("settings.styling.syntaxResults") },
  ];
  return (
    <SettingsGroupSection heading={t("settings.styling.syntaxColorsHeading")}>
      {rows.map((row, index) => (
        <React.Fragment key={row.key}>
          {index > 0 && <Separator />}
          <SyntaxColorDropdownRow
            label={row.label}
            value={syntaxColors[row.key]}
            t={t}
            onColorChange={(nextColor) => updateSyntaxColor(row.key, nextColor)}
          />
        </React.Fragment>
      ))}
    </SettingsGroupSection>
  );
}
