"use client";

import { useSyncExternalStore } from "react";
import { ExportFormatId } from "@/lib/auth/export-helpers";
import {
  AppLocale,
  TranslateFn,
  TranslationDictionary,
  createTranslator,
  getTranslations,
  isSupportedLocale,
} from "@/lib/i18n";
import {
  DEFAULT_GLOBAL_VARIABLES,
  GlobalVariableEntry,
  resolveGlobalVariables,
} from "@/lib/global-variables";
import { NumberFormatLocale } from "@/types/formatting";

export type ThemeSetting = "system" | "light" | "dark";
export type FontFamilySetting = "mono";
export type FontSizeSetting = 12 | 14 | 16;
export type LineSpacingSetting = "compact" | "regular" | "large";
export type AnswerAlignmentSetting = "left" | "right";
export type OnLaunchSetting = "last-sheet" | "new-sheet" | "sheet-list";
export type SortSheetsSetting = "updated" | "title" | "manual";
export type AnswerClickSetting = "copy" | "insert-reference" | "nothing";
export type TrashRetentionSetting =
  "immediate" | "7d" | "30d" | "90d" | "never";
export type CurrencyUpdateInterval = "15m" | "1h" | "6h" | "24h";
export type TimeFormatSetting = "24h" | "12h";
export type TimeUnitStyleSetting = "short" | "full";

export type SyntaxColorId =
  | "standard"
  | "blue"
  | "green"
  | "pink"
  | "purple"
  | "orange"
  | "teal"
  | "red"
  | "yellow"
  | "indigo"
  | "muted"
  | "gray";

export interface SyntaxColorsSettings {
  readonly numbers: SyntaxColorId;
  readonly operators: SyntaxColorId;
  readonly variables: SyntaxColorId;
  readonly units: SyntaxColorId;
  readonly comments: SyntaxColorId;
  readonly results: SyntaxColorId;
}

export interface TapySettings {
  readonly language: AppLocale;
  readonly trashRetention: TrashRetentionSetting;
  readonly theme: ThemeSetting;
  readonly fontFamily: FontFamilySetting;
  readonly fontSize: FontSizeSetting;
  readonly lineSpacing: LineSpacingSetting;
  readonly answerAlignment: AnswerAlignmentSetting;
  readonly syntaxColors: SyntaxColorsSettings;
  /** Einmalige Migration der alten Farb-Defaults; fehlt in Altprofilen. */
  readonly syntaxColorsMigrated?: boolean;
  readonly padOperators: boolean;
  readonly replaceMultiplicationWithTimes: boolean;
  readonly useQuickOperators: boolean;
  readonly showLineNumbers: boolean;
  readonly insertClosingParenthesis: boolean;
  readonly syncAcrossDevices: boolean;
  readonly autoBackups: boolean;
  readonly lastBackupAt: number | null;
  readonly onLaunchBehavior: OnLaunchSetting;
  readonly sortSheetsBy: SortSheetsSetting;
  readonly showFloatingTotal: boolean;
  readonly answerClickAction: AnswerClickSetting;
  readonly numberFormatLocale: NumberFormatLocale;
  readonly decimalPlaces: number;
  readonly thousandsSeparator: boolean;
  readonly notationForLargeNumbers: boolean;
  readonly useCurrencySymbols: boolean;
  readonly showTrailingZeros: boolean;
  readonly salesTaxRate: number;
  readonly timeFormat: TimeFormatSetting;
  readonly timeUnitStyle: TimeUnitStyleSetting;
  readonly hoursPerWorkday: number;
  readonly autoUpdateRates: boolean;
  readonly currencyUpdateInterval: CurrencyUpdateInterval;
  readonly globalVariables: ReadonlyArray<GlobalVariableEntry>;
  readonly preferredExportFormats: ReadonlyArray<ExportFormatId>;
}

const STORAGE_KEY_SETTINGS = "tapy.settings.v2";

export const DEFAULT_SYNTAX_COLORS: SyntaxColorsSettings = {
  numbers: "standard",
  operators: "muted",
  variables: "standard",
  units: "muted",
  comments: "muted",
  results: "standard",
};

/** Die Defaults vor der Linear-Angleichung (Spec §5, `fec68dd`). */
const LEGACY_DEFAULT_SYNTAX_COLORS: SyntaxColorsSettings = {
  numbers: "blue",
  operators: "standard",
  variables: "green",
  units: "pink",
  comments: "gray",
  results: "blue",
};

/**
 * Wahr, wenn das gespeicherte Profil noch exakt die alten Defaults traegt.
 * Wer auch nur eine Farbe bewusst anders gewaehlt hat, bleibt unangetastet.
 */
export function isLegacyDefaultSyntaxColors(
  colors: SyntaxColorsSettings
): boolean {
  const categories: ReadonlyArray<keyof SyntaxColorsSettings> = [
    "numbers",
    "operators",
    "variables",
    "units",
    "comments",
    "results",
  ];
  return categories.every(
    (category) => colors[category] === LEGACY_DEFAULT_SYNTAX_COLORS[category]
  );
}

export const DEFAULT_TAPY_SETTINGS: TapySettings = {
  language: "de",
  trashRetention: "30d",
  theme: "system",
  fontFamily: "mono",
  fontSize: 14,
  lineSpacing: "regular",
  answerAlignment: "right",
  syntaxColors: DEFAULT_SYNTAX_COLORS,
  padOperators: true,
  replaceMultiplicationWithTimes: false,
  useQuickOperators: true,
  showLineNumbers: true,
  insertClosingParenthesis: true,
  syncAcrossDevices: true,
  autoBackups: true,
  lastBackupAt: null,
  onLaunchBehavior: "last-sheet",
  sortSheetsBy: "updated",
  showFloatingTotal: true,
  answerClickAction: "copy",
  numberFormatLocale: "de-DE",
  decimalPlaces: 2,
  thousandsSeparator: true,
  notationForLargeNumbers: false,
  useCurrencySymbols: false,
  showTrailingZeros: false,
  salesTaxRate: 19,
  timeFormat: "24h",
  timeUnitStyle: "short",
  hoursPerWorkday: 8,
  autoUpdateRates: true,
  currencyUpdateInterval: "1h",
  globalVariables: DEFAULT_GLOBAL_VARIABLES,
  preferredExportFormats: ["md", "pdf", "csv", "png", "json"],
};

let cachedSettingsSnapshot: TapySettings = DEFAULT_TAPY_SETTINGS;
let hasHydratedClientSettings = false;
const settingsListeners = new Set<() => void>();

export function mergeStoredSettings(parsed: Partial<TapySettings>): TapySettings {
  const validLanguage: AppLocale =
    typeof parsed.language === "string" && isSupportedLocale(parsed.language)
      ? parsed.language
      : "de";
  const mergedColors: SyntaxColorsSettings = {
    ...DEFAULT_SYNTAX_COLORS,
    ...(parsed.syntaxColors ?? {}),
  };
  // Einmalig: nur wer noch exakt die alten Defaults hat, bekommt die neuen.
  const migratesSyntaxColors =
    parsed.syntaxColorsMigrated !== true &&
    isLegacyDefaultSyntaxColors(mergedColors);
  return {
    ...DEFAULT_TAPY_SETTINGS,
    ...parsed,
    fontFamily: "mono",
    language: validLanguage,
    syntaxColors: migratesSyntaxColors ? DEFAULT_SYNTAX_COLORS : mergedColors,
    syntaxColorsMigrated: true,
    globalVariables: resolveGlobalVariables(parsed.globalVariables),
  };
}

function parseStoredSettings(rawJson: string): TapySettings {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== "object" || parsed === null) {
      return DEFAULT_TAPY_SETTINGS;
    }
    return mergeStoredSettings(parsed as Partial<TapySettings>);
  } catch {
    return DEFAULT_TAPY_SETTINGS;
  }
}

function hydrateClientSettingsOnce(): void {
  if (hasHydratedClientSettings || typeof window === "undefined") return;
  hasHydratedClientSettings = true;
  const rawJson = window.localStorage.getItem(STORAGE_KEY_SETTINGS);
  cachedSettingsSnapshot = rawJson
    ? parseStoredSettings(rawJson)
    : DEFAULT_TAPY_SETTINGS;
  settingsListeners.forEach((listener) => listener());
}

export function getClientSettingsSnapshot(): TapySettings {
  return cachedSettingsSnapshot;
}

function getServerSettingsSnapshot(): TapySettings {
  return DEFAULT_TAPY_SETTINGS;
}

function subscribeToSettings(listener: () => void): () => void {
  settingsListeners.add(listener);
  if (!hasHydratedClientSettings && typeof window !== "undefined") {
    window.queueMicrotask(hydrateClientSettingsOnce);
  }
  return () => {
    settingsListeners.delete(listener);
  };
}

function commitSettings(nextSettings: TapySettings): void {
  cachedSettingsSnapshot = nextSettings;
  if (typeof window !== "undefined") {
    window.localStorage.setItem(
      STORAGE_KEY_SETTINGS,
      JSON.stringify(nextSettings)
    );
  }
  settingsListeners.forEach((listener) => listener());
}

export function updateSettings(partialSettings: Partial<TapySettings>): void {
  commitSettings({ ...getClientSettingsSnapshot(), ...partialSettings });
}

export function toggleExportFormat(formatId: ExportFormatId): void {
  const current = getClientSettingsSnapshot();
  const exists = current.preferredExportFormats.includes(formatId);
  const nextFormats = exists
    ? current.preferredExportFormats.filter((item) => item !== formatId)
    : [...current.preferredExportFormats, formatId];
  commitSettings({
    ...current,
    preferredExportFormats: nextFormats.length > 0 ? nextFormats : [formatId],
  });
}

export function updateSyntaxColor(
  category: keyof SyntaxColorsSettings,
  color: SyntaxColorId
): void {
  const current = getClientSettingsSnapshot();
  commitSettings({
    ...current,
    syntaxColors: { ...current.syntaxColors, [category]: color },
  });
}

export function addGlobalVariable(
  name: string = "neue_variable",
  value: string = "100"
): void {
  const current = getClientSettingsSnapshot();
  const nextEntry: GlobalVariableEntry = {
    id: `var-${Date.now()}-${current.globalVariables.length + 1}`,
    name,
    value,
  };
  commitSettings({
    ...current,
    globalVariables: [...current.globalVariables, nextEntry],
  });
}

export function updateGlobalVariable(
  variableId: string,
  field: "name" | "value",
  nextValue: string
): void {
  const current = getClientSettingsSnapshot();
  const updated = current.globalVariables.map((entry) =>
    entry.id === variableId ? { ...entry, [field]: nextValue } : entry
  );
  commitSettings({ ...current, globalVariables: updated });
}

export function removeGlobalVariable(variableId: string): void {
  const current = getClientSettingsSnapshot();
  const filtered = current.globalVariables.filter(
    (entry) => entry.id !== variableId
  );
  commitSettings({ ...current, globalVariables: filtered });
}

export function resetSettingsToDefaults(): void {
  commitSettings(DEFAULT_TAPY_SETTINGS);
}

export function useSettings(): TapySettings {
  return useSyncExternalStore(
    subscribeToSettings,
    getClientSettingsSnapshot,
    getServerSettingsSnapshot
  );
}

export function useTranslations(): TranslationDictionary {
  const settings = useSettings();
  return getTranslations(settings.language);
}

export function useT(): TranslateFn {
  const settings = useSettings();
  return createTranslator(settings.language);
}
