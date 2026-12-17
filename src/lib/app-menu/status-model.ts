import { SystemInfo } from "@/lib/desktop/desktop-bridge";
import { TranslateFn } from "@/lib/i18n";
import { formatReleaseDate } from "@/lib/release";
import { describeSystem } from "./system-description";

/**
 * Zeilen des lokalen Status-Dialogs als reine Funktion.
 *
 * Alle Werte stammen aus dem Build: die Version und das Datum aus
 * `release.json`, die Systemversion aus `system_info` (App) oder aus dem
 * User-Agent (Browser), der Kurs-Stand aus der mitgelieferten
 * `/api/rates`-Datei (`rates-status.ts`). Ohne diese Datei steht dort ein
 * Gedankenstrich statt eines erfundenen Datums.
 */

export interface StatusRow {
  readonly label: string;
  readonly value: string;
}

export interface StatusInput {
  readonly t: TranslateFn;
  readonly version: string;
  readonly releaseDate: string;
  readonly ratesDate: string | null;
  readonly language: string;
  readonly system: SystemInfo;
  readonly updatesEnabled: boolean;
}

export function buildStatusRows(input: StatusInput): ReadonlyArray<StatusRow> {
  const t = input.t;
  const releaseDate = formatReleaseDate(input.releaseDate, input.language);
  return [
    { label: t("statusVersion"), value: input.version },
    { label: t("statusReleased"), value: releaseDate },
    { label: t("statusSystem"), value: describeSystem(input.system) },
    {
      label: t("statusRates"),
      value: input.ratesDate
        ? t("releaseDaySnapshot", { date: input.ratesDate })
        : "—",
    },
    {
      label: t("statusUpdates"),
      value: input.updatesEnabled
        ? t("statusUpdatesOn")
        : t("statusUpdatesOff"),
    },
  ];
}
