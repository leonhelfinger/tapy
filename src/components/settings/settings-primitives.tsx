"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export interface SettingsSwitchRowProps {
  readonly title: string;
  readonly description?: string;
  readonly checked: boolean;
  readonly onCheckedChange: (nextChecked: boolean) => void;
}

export interface SelectOptionEntry<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
}

export interface SettingsSelectRowProps<TValue extends string> {
  readonly title: string;
  readonly description?: string;
  readonly value: TValue;
  readonly options: ReadonlyArray<SelectOptionEntry<TValue>>;
  readonly onValueChange: (nextValue: TValue) => void;
}

export function SettingsGroupSection({
  heading,
  children,
}: {
  readonly heading?: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      {heading && (
        <h3 className="px-1 text-ui font-medium tracking-tight text-foreground">
          {heading}
        </h3>
      )}
      <Card size="sm">
        <CardContent className="flex flex-col gap-3">{children}</CardContent>
      </Card>
    </div>
  );
}

export function SettingsSwitchRow(
  props: SettingsSwitchRowProps
): React.JSX.Element {
  return (
    <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ui font-medium text-foreground">
          {props.title}
        </span>
        {props.description && (
          <span className="text-ui text-muted-foreground">
            {props.description}
          </span>
        )}
      </div>
      <Switch
        checked={props.checked}
        onCheckedChange={(nextChecked) => props.onCheckedChange(nextChecked)}
      />
    </div>
  );
}

export function SettingsSelectRow<TValue extends string>(
  props: SettingsSelectRowProps<TValue>
): React.JSX.Element {
  const itemsRecord = Object.fromEntries(
    props.options.map((option) => [option.value, option.label])
  );
  const handleSelectChange = (selected: TValue | null): void => {
    if (selected !== null) props.onValueChange(selected);
  };
  return (
    <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-ui font-medium text-foreground">
          {props.title}
        </span>
        {props.description && (
          <span className="text-ui text-muted-foreground">
            {props.description}
          </span>
        )}
      </div>
      <Select
        items={itemsRecord}
        value={props.value}
        onValueChange={handleSelectChange}
      >
        <SelectTrigger className="w-full shrink-0 sm:w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {props.options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
