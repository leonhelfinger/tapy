"use client";

import * as React from "react";
import { showToast } from "@/components/ui/toast";
import { accountsEnabled } from "@/lib/features";
import type { AppLocale } from "@/lib/i18n";

/**
 * OAuth-Callbacks landen mit `code=`/`error=` in der URL. In einem Build ohne
 * Konten gibt es keine Anmeldung, also wird die URL nicht angefasst.
 */
export function useOAuthCallbackNotice(language: AppLocale): void {
  React.useEffect(() => {
    if (typeof window === "undefined" || !accountsEnabled) return;

    const search = window.location.search;
    const hash = window.location.hash;
    const isCallback =
      search.includes("code=") ||
      search.includes("error=") ||
      hash.includes("access_token=") ||
      hash.includes("error=");
    if (!isCallback) return;

    const params = new URLSearchParams(search);
    const oauthError = params.get("error");
    if (oauthError) {
      const description = params.get("error_description");
      showToast(
        oauthError === "access_denied"
          ? language === "en"
            ? "Sign in canceled."
            : "Anmeldung abgebrochen."
          : `Auth: ${description || oauthError}`
      );
    }
    window.history.replaceState({}, document.title, window.location.pathname);
  }, [language]);
}
