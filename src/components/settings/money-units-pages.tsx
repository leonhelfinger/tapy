"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCalculatedValue } from "@/engine";
import { TapySettings, updateSettings, useT } from "@/lib/settings-store";
import { CODE_TO_CURRENCY_SYMBOL } from "@/types/formatting";
import {
  SettingsGroupSection,
  SettingsSwitchRow,
} from "@/components/settings/settings-primitives";

export function buildFormattingFromSettings(settings: TapySettings) {
  return {
    decimalPlaces: settings.decimalPlaces,
    thousandsSeparator: settings.thousandsSeparator,
    notationForLargeNumbers: settings.notationForLargeNumbers,
    useCurrencySymbols: settings.useCurrencySymbols,
    showTrailingZeros: settings.showTrailingZeros,
    numberFormatLocale: settings.numberFormatLocale,
  };
}

export function MoneySettingsPage({
  settings,
}: {
  readonly settings: TapySettings;
}): React.JSX.Element {
  const t = useT();
  const moneyPreview = formatCalculatedValue(
    1.5,
    "USD",
    buildFormattingFromSettings(settings)
  );
  const symbolPairs = Object.entries(CODE_TO_CURRENCY_SYMBOL);
  return (
    <div className="flex flex-col gap-4">
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">
            {t("settings.money.moneyTabGeneral")}
          </TabsTrigger>
          <TabsTrigger value="symbols">
            {t("settings.money.moneyTabSymbols")}
          </TabsTrigger>
          <TabsTrigger value="tax">
            {t("settings.money.moneyTabTax")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <div className="pt-2">
            <SettingsGroupSection>
              <SettingsSwitchRow
                title={t("settings.money.useCurrencySymbolsTitle")}
                description={`${t("settings.money.useCurrencySymbolsDescription")} ("${moneyPreview}")`}
                checked={settings.useCurrencySymbols}
                onCheckedChange={(checked) =>
                  updateSettings({ useCurrencySymbols: checked })
                }
              />
              <Separator />
              <SettingsSwitchRow
                title={t("settings.money.showTrailingZerosTitle")}
                description={t("settings.money.showTrailingZerosDescription")}
                checked={settings.showTrailingZeros}
                onCheckedChange={(checked) =>
                  updateSettings({ showTrailingZeros: checked })
                }
              />
            </SettingsGroupSection>
          </div>
        </TabsContent>
        <TabsContent value="symbols">
          <div className="mt-2 overflow-hidden rounded-md border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    {t("settings.money.isoCryptoCodeColumn")}
                  </TableHead>
                  <TableHead>
                    {t("settings.money.prefixSymbolColumn")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {symbolPairs.map(([code, symbol]) => (
                  <TableRow key={code}>
                    <TableCell>
                      <span className="font-mono font-medium">{code}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-muted-foreground">
                        {symbol}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
        <TabsContent value="tax">
          <div className="pt-2">
            <SettingsGroupSection
              heading={t("settings.money.defaultVatHeading")}
            >
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-ui font-medium text-foreground">
                    {t("settings.money.standardTaxRateTitle")}
                  </span>
                  <span className="text-ui text-muted-foreground">
                    {t("settings.money.standardTaxRateDescription")}
                  </span>
                </div>
                <div className="w-24">
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={settings.salesTaxRate}
                    onChange={(event) => {
                      const rate = Number.parseFloat(event.target.value);
                      if (Number.isFinite(rate) && rate >= 0)
                        updateSettings({ salesTaxRate: rate });
                    }}
                    aria-label={t("settings.money.standardTaxRateTitle")}
                  />
                </div>
              </div>
            </SettingsGroupSection>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
