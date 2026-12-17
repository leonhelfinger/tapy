"use client";

import * as React from "react";
import { CheckCircle2Icon } from "lucide-react";
import { accountsEnabled } from "@/lib/features";
import { TranslateFn } from "@/lib/i18n";
import { CURRENCY_COUNTS } from "@/types/currency";

interface StoreFeatureListProps {
  readonly t: TranslateFn;
  readonly isEnglish: boolean;
}

/**
 * Listet die Pro-Funktionen. Wenn Konten deaktiviert sind (Tapy 1.0), erscheint
 * eine sachliche lokale Variante ohne Cloud-, Live- oder Echtzeit-Behauptungen.
 */
export function StoreFeatureList({
  t,
  isEnglish,
}: StoreFeatureListProps): React.JSX.Element {
  const features: ReadonlyArray<string> = accountsEnabled
    ? [
        t("settings.store.storeFeature1"),
        t("settings.store.storeFeature2", CURRENCY_COUNTS),
        t("settings.store.storeFeature3"),
        t("settings.store.storeFeature4"),
      ]
    : [
        isEnglish
          ? "Local on this device — no account, no cloud"
          : "Lokal auf diesem Gerät — ohne Konto und ohne Cloud",
        isEnglish
          ? `Currency conversion with ${CURRENCY_COUNTS.fiat} fiat & ${CURRENCY_COUNTS.crypto} crypto (release-day snapshot)`
          : `Umrechnung mit ${CURRENCY_COUNTS.fiat} Fiat- & ${CURRENCY_COUNTS.crypto} Kryptowährungen (Stand Release-Tag)`,
        isEnglish
          ? "Global variables & JSON sheetbook backups"
          : "Globale Variablen & JSON-Sheetbook-Backups",
        isEnglish
          ? "Future macOS & web updates included"
          : "Alle zukünftigen macOS- & Web-Updates inklusive",
      ];
  return (
    <div className="flex flex-col gap-2">
      {features.map((feature) => (
        <div
          key={feature}
          className="flex items-center gap-2 text-ui text-foreground"
        >
          <CheckCircle2Icon className="size-3.5 shrink-0 text-primary" />
          <span>{feature}</span>
        </div>
      ))}
    </div>
  );
}
