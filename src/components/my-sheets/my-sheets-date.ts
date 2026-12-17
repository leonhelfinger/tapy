import { AppLocale, TranslationDictionary } from "@/lib/i18n";

const DAY_MS = 24 * 60 * 60 * 1000;

/* Datumsspalte der Liste: heute/gestern als Wort, sonst Tag.Monat — Linears
   Format, ohne Uhrzeit und ohne Jahr. */
export function createDateFormatter(locale: AppLocale): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit" });
}

export function formatRelativeDate(
  updatedAt: number,
  formatter: Intl.DateTimeFormat,
  translations: TranslationDictionary
): string {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  if (updatedAt >= startOfToday) return translations.dateToday;
  if (updatedAt >= startOfToday - DAY_MS) return translations.dateYesterday;
  return formatter.format(new Date(updatedAt));
}
