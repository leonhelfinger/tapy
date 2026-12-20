"use client";

import * as React from "react";
import { CalculatorIcon, ExternalLinkIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/lib/settings-store";
import { RELEASE } from "@/lib/release";
import { SettingsGroupSection } from "./settings-primitives";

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
            <Badge variant="secondary">v{RELEASE.version}</Badge>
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
