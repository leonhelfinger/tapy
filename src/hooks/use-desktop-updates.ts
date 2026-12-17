import * as React from "react";
import { runDesktopUpdateCheck } from "@/lib/desktop/update-runtime";
import { useSettings } from "@/lib/settings-store";

/**
 * Checks for a signed desktop update once per app start.
 *
 * The check runs only inside the Tauri shell, never blocks startup and only
 * installs after the user confirms. Failures (offline, no release, a signature
 * mismatch) stay silent by design. Dialogs come from the Tauri dialog plugin
 * because WKWebView does not implement `window.confirm`/`alert`. The app is
 * not relaunched automatically: the completion dialog asks for a restart.
 */
export function useDesktopUpdates(): void {
  const { language } = useSettings();
  const isEnglishRef = React.useRef(language === "en");

  React.useEffect(() => {
    isEnglishRef.current = language === "en";
  }, [language]);

  React.useEffect(() => {
    runDesktopUpdateCheck(() => isEnglishRef.current);
  }, []);
}
