import {
  performDesktopUpdateCheck,
  type DesktopUpdateDependencies,
  type DesktopUpdateOutcome,
} from "@/lib/desktop/update-check";
import {
  scheduleDesktopUpdateCheck,
  type DesktopUpdateScheduleOptions,
} from "@/lib/desktop/update-schedule";

type DialogModule = typeof import("@tauri-apps/plugin-dialog");

export interface DesktopUpdateRuntimeDependencies {
  readonly schedule?: (options: DesktopUpdateScheduleOptions) => boolean;
  readonly perform?: (
    isEnglish: boolean,
    dependencies: DesktopUpdateDependencies
  ) => Promise<DesktopUpdateOutcome>;
  readonly loadDialog?: () => Promise<DialogModule>;
}

/**
 * Wiring for the update effect: schedules exactly one check per session and
 * maps the confirmation/completion prompts onto the Tauri dialog plugin.
 *
 * Extracted from the hook so the wiring itself is covered by tests without a
 * DOM: the hook must only call this function.
 */
export type DesktopUpdateLanguage = boolean | (() => boolean);

function resolveLanguage(language: DesktopUpdateLanguage): boolean {
  return typeof language === "function" ? language() : language;
}

export function runDesktopUpdateCheck(
  language: DesktopUpdateLanguage,
  dependencies: DesktopUpdateRuntimeDependencies = {}
): boolean {
  const schedule = dependencies.schedule ?? scheduleDesktopUpdateCheck;
  const perform = dependencies.perform ?? performDesktopUpdateCheck;
  const loadDialog =
    dependencies.loadDialog ?? (() => import("@tauri-apps/plugin-dialog"));

  return schedule({
    run: async () => {
      await perform(resolveLanguage(language), {
        confirm: async ({ title, message, installLabel, laterLabel }) => {
          const { ask } = await loadDialog();
          return ask(message, {
            title,
            kind: "info",
            okLabel: installLabel,
            cancelLabel: laterLabel,
          });
        },
        notify: async ({ title, message }) => {
          const { message: showMessage } = await loadDialog();
          await showMessage(message, { title, kind: "info" });
        },
      });
    },
  });
}
