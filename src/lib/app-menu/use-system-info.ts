"use client";

import * as React from "react";
import {
  describeBrowserSystem,
} from "@/lib/app-menu/system-description";
import { getSystemInfo, isDesktop, SystemInfo } from "@/lib/desktop/desktop-bridge";

/**
 * Systemangabe fuer Status und Feedback: im Browser nur der Plattformname
 * (der User-Agent friert die macOS-Version ein), in der App die echte
 * Version aus `system_info`.
 */
export function useSystemInfo(): SystemInfo {
  const [system, setSystem] = React.useState<SystemInfo>(() =>
    typeof navigator === "undefined"
      ? { os: "", version: null }
      : describeBrowserSystem(navigator.userAgent)
  );

  React.useEffect(() => {
    if (!isDesktop()) return;
    let isCancelled = false;
    void getSystemInfo()
      .then((info) => {
        if (!isCancelled) setSystem(info);
      })
      .catch(() => {});
    return () => {
      isCancelled = true;
    };
  }, []);

  return system;
}
