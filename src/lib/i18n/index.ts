import { DE_TRANSLATIONS } from "./locales/de";
import { EN_TRANSLATIONS } from "./locales/en";
import { ES_TRANSLATIONS } from "./locales/es";
import { FR_TRANSLATIONS } from "./locales/fr";
import { ID_TRANSLATIONS } from "./locales/id";
import { IT_TRANSLATIONS } from "./locales/it";
import { JA_TRANSLATIONS } from "./locales/ja";
import { PT_TRANSLATIONS } from "./locales/pt";
import { ZH_TRANSLATIONS } from "./locales/zh";
import {
  AppLocale,
  LocaleOption,
  SETTINGS_PATH_TO_KEY,
  SUPPORTED_LOCALE_OPTIONS,
  SettingsTranslationPath,
  SyntaxCategoryKey,
  SyntaxCategoryPath,
  SyntaxDescriptionKey,
  SyntaxDescriptionPath,
  SyntaxTranslationPath,
  TranslateFn,
  TranslationDictionary,
  TranslationKeyOrPath,
  TranslationParameters,
} from "./types";

export {
  SETTINGS_PATH_TO_KEY,
  SUPPORTED_LOCALE_OPTIONS,
  type AppLocale,
  type LocaleOption,
  type SettingsTranslationPath,
  type SyntaxCategoryKey,
  type SyntaxCategoryPath,
  type SyntaxDescriptionKey,
  type SyntaxDescriptionPath,
  type SyntaxTranslationPath,
  type TranslateFn,
  type TranslationDictionary,
  type TranslationKeyOrPath,
  type TranslationParameters,
};

const SUPPORTED_LOCALE_SET: ReadonlySet<string> = new Set<AppLocale>([
  "de",
  "en",
  "es",
  "fr",
  "it",
  "pt",
  "zh",
  "ja",
  "id",
]);

export const TRANSLATIONS_BY_LOCALE: Readonly<
  Record<AppLocale, TranslationDictionary>
> = {
  de: DE_TRANSLATIONS,
  en: EN_TRANSLATIONS,
  es: ES_TRANSLATIONS,
  fr: FR_TRANSLATIONS,
  it: IT_TRANSLATIONS,
  pt: PT_TRANSLATIONS,
  zh: ZH_TRANSLATIONS,
  ja: JA_TRANSLATIONS,
  id: ID_TRANSLATIONS,
};

/**
 * Trennzeichen zwischen primärem Sprach-Subtag und Regionscode (z. B. "de-DE" oder "en_US").
 * Positiv-Beispiele: "de-DE" -> ["de", "DE"], "en_US" -> ["en", "US"]
 * Negativ-Beispiele: "de" -> ["de"]
 */
const LOCALE_SUBTAG_SEPARATOR_PATTERN = /[-_]/;

/**
 * Prüft, ob ein Sprachcode zu den 9 unterstützten App-Sprachen gehört.
 */
export function isSupportedLocale(value: string): value is AppLocale {
  return SUPPORTED_LOCALE_SET.has(value);
}

/**
 * Löst einen Sprach-Tag auf eine unterstützte App-Sprache auf (Standard: Deutsch "de", Fallback: Englisch "en").
 */
export function detectBrowserLocale(rawLanguageTag?: string): AppLocale {
  if (!rawLanguageTag || rawLanguageTag.trim().length === 0) return "de";
  const primarySubtag =
    rawLanguageTag
      .trim()
      .toLowerCase()
      .split(LOCALE_SUBTAG_SEPARATOR_PATTERN)[0] ?? "de";
  if (isSupportedLocale(primarySubtag)) return primarySubtag;
  return "en";
}

/**
 * Gibt das Übersetzungswörterbuch für die gewählte Sprache zurück (Fallback: Englisch "en").
 */
export function getTranslations(locale: AppLocale): TranslationDictionary {
  return TRANSLATIONS_BY_LOCALE[locale] ?? EN_TRANSLATIONS;
}

function isSettingsTranslationPath(
  key: TranslationKeyOrPath
): key is SettingsTranslationPath {
  return key in SETTINGS_PATH_TO_KEY;
}

/**
 * Übersetzt einen sprechenden Pfad (z. B. "settings.general.languageTitle" oder "syntax.categories.basicMath")
 * oder Dictionary-Schlüssel mit automatischer Fallback-Kette auf Englisch ("en"), falls ein Wert leer oder nicht vorhanden ist.
 */
/**
 * Platzhalter in Übersetzungstexten, z. B. "{fiat}" oder "{crypto}".
 */
const TRANSLATION_PLACEHOLDER_PATTERN = /\{([a-zA-Z0-9_]+)\}/g;

function resolveTranslation(
  locale: AppLocale,
  key: TranslationKeyOrPath
): string {
  const activeDict = TRANSLATIONS_BY_LOCALE[locale] ?? EN_TRANSLATIONS;

  if (typeof key === "string" && key.startsWith("syntax.categories.")) {
    const categoryKey = key.slice(
      "syntax.categories.".length
    ) as SyntaxCategoryKey;
    const localized = activeDict.syntax?.categories?.[categoryKey];
    if (typeof localized === "string" && localized.trim().length > 0) {
      return localized;
    }
    return EN_TRANSLATIONS.syntax?.categories?.[categoryKey] ?? categoryKey;
  }

  if (typeof key === "string" && key.startsWith("syntax.descriptions.")) {
    const descriptionKey = key.slice(
      "syntax.descriptions.".length
    ) as SyntaxDescriptionKey;
    const localized = activeDict.syntax?.descriptions?.[descriptionKey];
    if (typeof localized === "string" && localized.trim().length > 0) {
      return localized;
    }
    return (
      EN_TRANSLATIONS.syntax?.descriptions?.[descriptionKey] ?? descriptionKey
    );
  }

  const dictionaryKey: keyof TranslationDictionary = isSettingsTranslationPath(
    key
  )
    ? SETTINGS_PATH_TO_KEY[key]
    : (key as keyof TranslationDictionary);
  const localizedValue = activeDict[dictionaryKey];
  if (typeof localizedValue === "string" && localizedValue.trim().length > 0) {
    return localizedValue;
  }
  const fallbackValue = EN_TRANSLATIONS[dictionaryKey];
  if (typeof fallbackValue === "string") {
    return fallbackValue;
  }
  return String(key);
}

/**
 * Übersetzt einen Schlüssel und ersetzt benannte Platzhalter wie "{fiat}".
 * Unbekannte Platzhalter bleiben unverändert stehen.
 */
function applyTranslationParameters(
  value: string,
  parameters?: TranslationParameters
): string {
  if (!parameters) return value;
  return value.replace(
    TRANSLATION_PLACEHOLDER_PATTERN,
    (placeholder: string, name: string): string => {
      const replacement = parameters[name];
      return replacement === undefined ? placeholder : String(replacement);
    }
  );
}

/**
 * Übersetzt einen sprechenden Pfad oder Dictionary-Schlüssel und füllt Platzhalter.
 */
export function translateKey(
  locale: AppLocale,
  key: TranslationKeyOrPath,
  parameters?: TranslationParameters
): string {
  return applyTranslationParameters(
    resolveTranslation(locale, key),
    parameters
  );
}

/**
 * Erzeugt eine gebundene Übersetzungsfunktion t(key, parameters) für die angegebene Sprache mit Fallback auf Englisch.
 */
export function createTranslator(locale: AppLocale): TranslateFn {
  return (
    key: TranslationKeyOrPath,
    parameters?: TranslationParameters
  ): string => translateKey(locale, key, parameters);
}
