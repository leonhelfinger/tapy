"use client";

import * as React from "react";
import { useSettings } from "@/lib/settings-store";

/** Hält das Dokument-Sprachattribut mit der aktiven UI-Sprache synchron. */
export function HtmlLangSync(): null {
  const settings = useSettings();
  React.useEffect(() => {
    document.documentElement.lang = settings.language;
  }, [settings.language]);
  return null;
}
