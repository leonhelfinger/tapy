"use client";

import * as React from "react";
import { CalculatorIcon, ExternalLinkIcon, SparklesIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { accountsEnabled } from "@/lib/features";
import { useSettings, useT } from "@/lib/settings-store";
import { SettingsGroupSection } from "./settings-primitives";
import { StoreFeatureList } from "./store-feature-list";
import { StoreScopeNote } from "./store-scope-note";

export function StoreSettingsPage(): React.JSX.Element {
  const t = useT();
  const settings = useSettings();
  const isEnglish = settings.language === "en";
  const [purchaseNotice, setPurchaseNotice] = React.useState<string | null>(
    null
  );
  return (
    <div className="flex flex-col gap-4">
      {!accountsEnabled && <StoreScopeNote isEnglish={isEnglish} />}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle>
              <span className="flex items-center gap-2 text-title font-medium tracking-[-0.015em]">
                <SparklesIcon className="size-4 text-primary" />
                {t("settings.store.storeLifetimeTitle")}
              </span>
            </CardTitle>
            <Badge>{t("settings.store.storePriceOnce")}</Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-ui text-muted-foreground">
            {t("settings.store.storeDescription")}
          </p>
          <StoreFeatureList t={t} isEnglish={isEnglish} />
          <Separator />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Button
                onClick={() =>
                  setPurchaseNotice(t("settings.store.storeDescription"))
                }
              >
                {t("settings.store.buyNowButton")}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  setPurchaseNotice(t("settings.store.restorePurchasesButton"))
                }
              >
                {t("settings.store.restorePurchasesButton")}
              </Button>
            </div>
            <span className="text-ui text-muted-foreground">
              {t("settings.store.orMonthlyLabel")}
            </span>
          </div>
          {purchaseNotice && (
            <p className="rounded-md bg-muted px-3 py-2 text-ui text-foreground">
              {purchaseNotice}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function AboutSettingsPage({
  onOpenSyntaxHelp,
}: {
  readonly onOpenSyntaxHelp: () => void;
}): React.JSX.Element {
  const t = useT();
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4 px-1">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground ">
          <CalculatorIcon className="size-7" />
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="text-title font-medium tracking-[-0.015em] text-foreground">
              {t("settings.nav.groupTapy")}
            </span>
            <Badge variant="secondary">v1.0.0</Badge>
          </div>
          <span className="text-ui text-muted-foreground">
            {t("settings.about.aboutTagline")}
          </span>
        </div>
      </div>
      <Tabs defaultValue="links">
        <TabsList>
          <TabsTrigger value="links">
            {t("settings.about.aboutTabLinks")}
          </TabsTrigger>
          <TabsTrigger value="people">
            {t("settings.about.aboutTabPeople")}
          </TabsTrigger>
          <TabsTrigger value="tech">
            {t("settings.about.aboutTabTech")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="links">
          <div className="pt-2">
            <SettingsGroupSection>
              <a
                href="https://gettapy.com"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-ui font-medium text-foreground"
              >
                <span>{t("settings.about.officialWebsiteLabel")}</span>
                <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
              </a>
              <Separator />
              <button
                type="button"
                onClick={onOpenSyntaxHelp}
                className="flex items-center justify-between text-start text-ui font-medium text-foreground"
              >
                <span>{t("settings.about.interactiveSyntaxDocsLabel")}</span>
                <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
              </button>
              <Separator />
              <a
                href="/terms"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-ui font-medium text-foreground"
              >
                <span>Terms of Service (Nutzungsbedingungen)</span>
                <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
              </a>
              <Separator />
              <a
                href="/privacy"
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between text-ui font-medium text-foreground"
              >
                <span>Privacy Policy (Datenschutzerklärung)</span>
                <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
              </a>
              <Separator />
              <a
                href="mailto:support@gettapy.com"
                className="flex items-center justify-between text-ui font-medium text-foreground"
              >
                <span>{t("settings.about.sendFeedbackLabel")}</span>
                <ExternalLinkIcon className="size-3.5 text-muted-foreground" />
              </a>
            </SettingsGroupSection>
          </div>
        </TabsContent>
        <TabsContent value="people">
          <div className="pt-2">
            <SettingsGroupSection heading={t("settings.about.aboutTabPeople")}>
              <div className="flex items-center justify-between text-ui">
                <span className="font-medium text-foreground">
                  {t("settings.about.aboutPeopleDevelopmentLabel")}
                </span>
                <span className="text-muted-foreground">
                  {t("settings.about.aboutPeopleTeamValue")}
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between text-ui">
                <span className="font-medium text-foreground">
                  {t("settings.about.aboutPeopleDesignLabel")}
                </span>
                <span className="text-muted-foreground">
                  {t("settings.about.aboutPeopleDesignValue")}
                </span>
              </div>
            </SettingsGroupSection>
          </div>
        </TabsContent>
        <TabsContent value="tech">
          <div className="pt-2">
            <SettingsGroupSection heading={t("settings.about.aboutTabTech")}>
              <div className="flex items-center justify-between text-ui">
                <span className="font-medium text-foreground">
                  {t("settings.about.aboutTechFrameworkLabel")}
                </span>
                <span className="font-mono text-muted-foreground">
                  Next.js 16 · React 19
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between text-ui">
                <span className="font-medium text-foreground">
                  {t("settings.about.aboutTechUiLabel")}
                </span>
                <span className="font-mono text-muted-foreground">
                  shadcn/ui · Tailwind CSS v4
                </span>
              </div>
              <Separator />
              <div className="flex items-center justify-between text-ui">
                <span className="font-medium text-foreground">
                  {t("settings.about.aboutTechFeedsLabel")}
                </span>
                <span className="font-mono text-muted-foreground">
                  {t("settings.about.aboutTechFeedsValue")}
                </span>
              </div>
            </SettingsGroupSection>
          </div>
        </TabsContent>
      </Tabs>
      <p className="px-1 text-ui text-muted-foreground">
        {t("settings.about.aboutLicenseNotice")}
      </p>
    </div>
  );
}
