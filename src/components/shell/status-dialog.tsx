"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formatRatesDate,
  loadRatesLastUpdatedAt,
} from "@/lib/app-menu/rates-status";
import { buildStatusRows, StatusRow } from "@/lib/app-menu/status-model";
import { describeBrowserSystem } from "@/lib/app-menu/system-description";
import { getSystemInfo, isDesktop } from "@/lib/desktop/desktop-bridge";
import { updatesEnabled } from "@/lib/features";
import { RELEASE } from "@/lib/release";
import { useSettings, useT, useTranslations } from "@/lib/settings-store";

export interface StatusDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Was der Browser melden kann, ohne eine Version zu erfinden. */
function readBrowserSystem(): { os: string; version: string | null } {
  if (typeof navigator === "undefined") return { os: "", version: null };
  return describeBrowserSystem(navigator.userAgent);
}

/**
 * Lokaler Status: Version, Release-Datum, System, Kurse und Updates. Alle
 * Werte kommen aus dem Build oder aus dem Geraet, nichts aus dem Netz.
 */
export function StatusDialog(props: StatusDialogProps): React.JSX.Element {
  const translations = useTranslations();
  const t = useT();
  const settings = useSettings();
  const [system, setSystem] = React.useState(readBrowserSystem);
  const [ratesDate, setRatesDate] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!props.open || !isDesktop()) return;
    let isCancelled = false;
    void getSystemInfo()
      .then((info) => {
        if (!isCancelled) setSystem(info);
      })
      .catch(() => {});
    return () => {
      isCancelled = true;
    };
  }, [props.open]);

  React.useEffect(() => {
    if (!props.open) return;
    let isCancelled = false;
    void loadRatesLastUpdatedAt().then((lastUpdatedAt) => {
      if (isCancelled || lastUpdatedAt === null) return;
      setRatesDate(formatRatesDate(lastUpdatedAt, settings.language));
    });
    return () => {
      isCancelled = true;
    };
  }, [props.open, settings.language]);

  const rows: ReadonlyArray<StatusRow> = buildStatusRows({
    t,
    version: RELEASE.version,
    releaseDate: RELEASE.date,
    ratesDate,
    language: settings.language,
    system,
    updatesEnabled,
  });

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="sm:max-w-[min(420px,calc(100vw-2rem))]">
        <DialogHeader>
          <DialogTitle>{translations.appMenuStatus}</DialogTitle>
        </DialogHeader>
        <dl className="flex flex-col">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex h-(--height-sidebar-row) items-center justify-between gap-3 text-ui"
            >
              <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
              <dd className="truncate text-right text-foreground">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
