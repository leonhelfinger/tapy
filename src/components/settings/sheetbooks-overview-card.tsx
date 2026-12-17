"use client";

import * as React from "react";
import { FilesIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { TranslateFn } from "@/lib/i18n";
import { SettingsGroupSection } from "@/components/settings/settings-primitives";

export function SheetbooksOverviewCard(props: {
  readonly sheetsCount: number;
  readonly t: TranslateFn;
  readonly onExportBackup: () => void;
  readonly onResetSheets: () => void;
}): React.JSX.Element {
  const { sheetsCount, t, onExportBackup, onResetSheets } = props;
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const sheetsLabel =
    sheetsCount === 1
      ? t("settings.general.sheetsWorkspaceSummaryOne")
      : `${sheetsCount} ${t("settings.general.sheetsWorkspaceSummary")}`;

  return (
    <div className="flex flex-col gap-3">
      <Card size="sm">
        <CardContent className="flex items-center gap-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-icon-blue text-icon-fg">
            <FilesIcon className="size-4" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-ui font-medium text-foreground">
              {t("settings.general.sheetbooksTitle")}
            </span>
            <span className="text-ui text-muted-foreground">
              {t("settings.general.sheetbooksDescription")}
            </span>
          </div>
        </CardContent>
      </Card>
      <SettingsGroupSection>
        <div className="flex items-center justify-between text-ui">
          <span className="font-medium text-foreground">
            {t("settings.general.locationLabel")}
          </span>
          <span className="text-muted-foreground">
            {t("settings.general.managedByTapy")}
          </span>
        </div>
        <Separator />
        <div className="flex items-center justify-between text-ui">
          <span className="font-medium text-foreground">
            {t("settings.general.contentsLabel")}
          </span>
          <span className="text-muted-foreground">{sheetsLabel}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button variant="secondary" size="sm" onClick={onExportBackup}>
            {t("settings.general.exportJson")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmOpen(true)}
          >
            <RotateCcwIcon data-icon="inline-start" />
            {t("settings.general.resetWorkspace")}
          </Button>
        </div>
      </SettingsGroupSection>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("settings.general.resetWorkspaceTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("settings.general.resetWorkspaceDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                onResetSheets();
                setConfirmOpen(false);
              }}
            >
              {t("settings.general.resetWorkspace")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
