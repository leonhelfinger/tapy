"use client";

import * as React from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExchangeRatesState } from "@/hooks/use-exchange-rates";
import { accountsEnabled } from "@/lib/features";
import { TapySettings, useSettings, useT } from "@/lib/settings-store";
import { SheetDocument } from "@/types/sheets";
import { CurrenciesSettingsPage } from "@/components/settings/currencies-assistant-pages";
import {
  DatesTimesSettingsPage,
  MoneySettingsPage,
  NumbersSettingsPage,
} from "@/components/settings/formatting-pages";
import {
  BehaviorSettingsPage,
  EditingSettingsPage,
  GeneralSettingsPage,
} from "@/components/settings/preferences-pages";
import { ProfileSettingsPage } from "@/components/settings/profile-settings-page";
import {
  SETTINGS_NAV_GROUPS,
  SettingsTabId,
  findSettingsNavLabel,
  resolveSettingsTab,
} from "@/components/settings/settings-nav-config";
import { SettingsLeftSidebar } from "@/components/settings/settings-sidebar";
import {
  StylingSettingsPage,
  VariablesSettingsPage,
} from "@/components/settings/styling-variables-pages";
import { AboutSettingsPage } from "@/components/settings/tapy-info-pages";

export interface SettingsDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly exchangeRates: ExchangeRatesState;
  readonly onResetSheets: () => void;
  readonly onInsertSnippet: (snippet: string) => void;
  readonly onOpenSyntaxHelp: () => void;
  readonly onOpenAuth?: () => void;
  readonly defaultTab?: SettingsTabId;
}

function SettingsActiveTabContent(props: {
  readonly activeTab: SettingsTabId;
  readonly settings: TapySettings;
  readonly sheets: ReadonlyArray<SheetDocument>;
  readonly exchangeRates: ExchangeRatesState;
  readonly onResetSheets: () => void;
  readonly onInsertSnippet: (snippet: string) => void;
  readonly onOpenSyntaxHelp: () => void;
  readonly onOpenAuth?: () => void;
}): React.JSX.Element {
  const { activeTab, settings } = props;
  switch (activeTab) {
    case "profile":
      if (!accountsEnabled) {
        return (
          <GeneralSettingsPage
            settings={settings}
            sheets={props.sheets}
            onResetSheets={props.onResetSheets}
          />
        );
      }
      return (
        <ProfileSettingsPage
          sheetsCount={props.sheets.length}
          onOpenAuth={() => props.onOpenAuth?.()}
        />
      );
    case "general":
      return (
        <GeneralSettingsPage
          settings={settings}
          sheets={props.sheets}
          onResetSheets={props.onResetSheets}
        />
      );
    case "editing":
      return <EditingSettingsPage settings={settings} />;
    case "styling":
      return <StylingSettingsPage settings={settings} />;
    case "behavior":
      return <BehaviorSettingsPage settings={settings} />;
    case "variables":
      return <VariablesSettingsPage settings={settings} />;
    case "numbers":
      return <NumbersSettingsPage settings={settings} />;
    case "dates-times":
      return <DatesTimesSettingsPage settings={settings} />;
    case "money":
      return <MoneySettingsPage settings={settings} />;
    case "currencies":
      return (
        <CurrenciesSettingsPage
          settings={settings}
          exchangeRates={props.exchangeRates}
        />
      );
    case "about":
      return <AboutSettingsPage onOpenSyntaxHelp={props.onOpenSyntaxHelp} />;
  }
}

export function SettingsDialog(props: SettingsDialogProps): React.JSX.Element {
  const [userSelectedTab, setUserSelectedTab] =
    React.useState<SettingsTabId | null>(null);

  // 1.0 has no accounts: the profile tab does not exist in this build.
  const activeTab = resolveSettingsTab(
    userSelectedTab ?? props.defaultTab ?? "general"
  );
  const settings = useSettings();
  const t = useT();
  const handleClose = (): void => {
    setUserSelectedTab(null);
    props.onOpenChange(false);
  };
  const handleOpenChange = (open: boolean): void => {
    if (!open) {
      setUserSelectedTab(null);
    }
    props.onOpenChange(open);
  };

  return (
    <Dialog open={props.open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[600px] max-h-[calc(100svh-2rem)] w-[860px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-lg border border-hairline-overlay bg-popover p-0 text-popover-foreground shadow-dialog sm:max-w-[min(860px,calc(100vw-2rem))] sm:flex-row"
      >
        <DialogTitle className="sr-only">
          {t("settings.dialog.title")}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {t("settings.dialog.description")}
        </DialogDescription>
        <SettingsLeftSidebar
          activeTab={activeTab}
          t={t}
          onSelectTab={setUserSelectedTab}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto no-scrollbar p-4 pb-6 sm:p-6 sm:pb-8">
          <div className="mb-3 sm:hidden">
            <label className="sr-only" htmlFor="tapy-settings-category">
              {t("settings.dialog.categoriesAriaLabel")}
            </label>
            <select
              id="tapy-settings-category"
              aria-label={t("settings.dialog.categoriesAriaLabel")}
              value={activeTab}
              onChange={(event) =>
                setUserSelectedTab(event.target.value as SettingsTabId)
              }
              className="h-9 w-full rounded-md border border-hairline bg-chip-surface px-2.5 text-ui text-foreground focus-visible:outline-1"
            >
              {SETTINGS_NAV_GROUPS.map((group) => (
                <optgroup
                  key={group.groupLabelPath}
                  label={t(group.groupLabelPath)}
                >
                  {group.items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {t(item.labelPath)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="mb-5 flex items-center justify-between gap-2">
            <h2 className="font-heading text-title font-medium tracking-[-0.015em] text-foreground">
              {findSettingsNavLabel(activeTab, t)}
            </h2>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={handleClose}
              aria-label={t("settings.dialog.close")}
              className="size-7 rounded-md text-muted-foreground"
            >
              <XIcon className="size-4" />
            </Button>
          </div>
          <SettingsActiveTabContent
            activeTab={activeTab}
            settings={settings}
            sheets={props.sheets}
            exchangeRates={props.exchangeRates}
            onResetSheets={props.onResetSheets}
            onInsertSnippet={(snippet) => {
              props.onInsertSnippet(snippet);
              handleClose();
            }}
            onOpenSyntaxHelp={() => {
              handleClose();
              props.onOpenSyntaxHelp();
            }}
            onOpenAuth={() => {
              handleClose();
              props.onOpenAuth?.();
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
