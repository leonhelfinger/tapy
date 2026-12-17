export interface UpdatePromptText {
  readonly title: string;
  readonly message: string;
  readonly installLabel: string;
  readonly laterLabel: string;
  readonly installedTitle: string;
  readonly installedMessage: string;
}

/**
 * Builds the confirmation and completion copy shown by the desktop updater.
 * Only the two shipped UI languages are covered; every other locale falls
 * back to English so a missing translation never blocks an update.
 */
export function buildUpdatePrompts(
  version: string,
  isEnglish: boolean
): UpdatePromptText {
  if (isEnglish) {
    return {
      title: "Update available",
      message: `Tapy ${version} is available. Install it now?`,
      installLabel: "Install update",
      laterLabel: "Later",
      installedTitle: "Update installed",
      installedMessage:
        "The new version is ready. Restart Tapy to finish the update.",
    };
  }

  return {
    title: "Update verfügbar",
    message: `Tapy ${version} ist verfügbar. Jetzt installieren?`,
    installLabel: "Update installieren",
    laterLabel: "Später",
    installedTitle: "Update installiert",
    installedMessage:
      "Die neue Version ist bereit. Bitte starte Tapy neu, um das Update abzuschließen.",
  };
}
