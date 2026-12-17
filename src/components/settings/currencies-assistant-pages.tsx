"use client";

import * as React from "react";
import { RefreshCwIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ExchangeRatesState } from "@/hooks/use-exchange-rates";
import { liveDataEnabled } from "@/lib/features";
import { RELEASE, formatReleaseDate } from "@/lib/release";
import { CURRENCY_COUNTS } from "@/types/currency";
import { TranslateFn } from "@/lib/i18n";
import {
  CurrencyUpdateInterval,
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

export function buildRateIntervalOptions(
  t: TranslateFn
): ReadonlyArray<SelectOptionEntry<CurrencyUpdateInterval>> {
  return [
    { value: "15m", label: t("settings.dataSources.interval15m") },
    { value: "1h", label: t("settings.dataSources.interval1h") },
    { value: "6h", label: t("settings.dataSources.interval6h") },
    { value: "24h", label: t("settings.dataSources.interval24h") },
  ];
}

export function CurrenciesSettingsPage({
  settings,
  exchangeRates,
}: {
  readonly settings: TapySettings;
  readonly exchangeRates: ExchangeRatesState;
}): React.JSX.Element {
  const t = useT();
  const isEnglish = settings.language === "en";
  const intervalOptions = React.useMemo(() => buildRateIntervalOptions(t), [t]);
  const rateEntries = Object.entries(exchangeRates.ratesInUsd).slice(0, 12);
  return (
    <div className="flex flex-col gap-4">
      <SettingsGroupSection
        heading={
          liveDataEnabled
            ? t("settings.dataSources.liveCurrencyFeedsHeading")
            : isEnglish
              ? "Exchange rates (release-day snapshot)"
              : "Währungskurse (Stand Release-Tag)"
        }
      >
        {liveDataEnabled ? (
          <>
            <SettingsSwitchRow
              title={t("settings.dataSources.autoUpdateRatesTitle")}
              description={t(
                "settings.dataSources.autoUpdateRatesDescription",
                CURRENCY_COUNTS
              )}
              checked={settings.autoUpdateRates}
              onCheckedChange={(checked) =>
                updateSettings({ autoUpdateRates: checked })
              }
            />
            <Separator />
            <SettingsSelectRow
              title={t("settings.dataSources.refreshIntervalTitle")}
              value={settings.currencyUpdateInterval}
              options={intervalOptions}
              onValueChange={(val) =>
                updateSettings({ currencyUpdateInterval: val })
              }
            />
          </>
        ) : (
          <p className="text-ui text-muted-foreground">
            {isEnglish
              ? "Live exchange rates are not part of Tapy 1.0. The calculator uses the fixed reference rates shown below."
              : "Live-Kurse sind nicht Teil von Tapy 1.0. Der Rechner nutzt die unten gezeigten festen Richtwerte."}
          </p>
        )}
        <Separator />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Badge variant={exchangeRates.isLive ? "secondary" : "outline"}>
              {!liveDataEnabled
                ? t("settings.dataSources.releaseDaySnapshot", {
                    date: formatReleaseDate(RELEASE.date, settings.language),
                  })
                : exchangeRates.isLive
                  ? t("settings.dataSources.liveFeedActive")
                  : t("settings.dataSources.fallbackCache")}
            </Badge>
            <span className="text-ui text-muted-foreground">
              {t("settings.dataSources.fiatCryptoSummary", CURRENCY_COUNTS)}
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={!liveDataEnabled || exchangeRates.isRefreshing}
            onClick={() => void exchangeRates.refreshRates()}
          >
            <RefreshCwIcon data-icon="inline-start" />
            {t("settings.dataSources.fetchLatestRates")}
          </Button>
        </div>
      </SettingsGroupSection>
      <div className="overflow-hidden rounded-md border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                {t("settings.dataSources.currencyAssetColumn")}
              </TableHead>
              <TableHead>
                {t("settings.dataSources.usdEquivalentColumn")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rateEntries.map(([code, usdRate]) => (
              <TableRow key={code}>
                <TableCell>
                  <span className="font-mono font-medium">{code}</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-muted-foreground tabular-nums">
                    ${" "}
                    {usdRate >= 1
                      ? usdRate.toLocaleString("en-US", {
                          maximumFractionDigits: 2,
                        })
                      : usdRate.toFixed(4)}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
