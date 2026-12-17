import { updateDebugLogging } from "@/lib/features";
import { buildUpdatePrompts } from "@/lib/desktop/update-prompts";

export type DesktopUpdateOutcome =
  "no-update" | "declined" | "installed" | "failed";

export interface DesktopUpdateDialogOptions {
  readonly title: string;
  readonly message: string;
  readonly installLabel: string;
  readonly laterLabel: string;
}

export interface DesktopUpdateNotification {
  readonly title: string;
  readonly message: string;
}

export interface DesktopUpdateDependencies {
  /** Asks the user before downloading and installing. */
  readonly confirm: (options: DesktopUpdateDialogOptions) => Promise<boolean>;
  /** Tells the user that the install finished. */
  readonly notify: (options: DesktopUpdateNotification) => Promise<void>;
}

type UpdaterModule = typeof import("@tauri-apps/plugin-updater");
type UpdateHandle = NonNullable<Awaited<ReturnType<UpdaterModule["check"]>>>;

/**
 * Runs one desktop update check without ever throwing.
 *
 * A missing release, an offline network or a failed Tauri signature check all
 * end in "failed": the hook shows nothing in that case, so an unsigned or
 * empty manifest can never surface a dialog or log noise to the user. The
 * resource is closed on every path, including partial downloads.
 */
export async function performDesktopUpdateCheck(
  isEnglish: boolean,
  dependencies: DesktopUpdateDependencies,
  loadUpdater: () => Promise<UpdaterModule> = () =>
    import("@tauri-apps/plugin-updater")
): Promise<DesktopUpdateOutcome> {
  let update: UpdateHandle | undefined;

  try {
    const { check } = await loadUpdater();
    const checked = await check();
    if (!checked) return "no-update";
    update = checked;

    const prompts = buildUpdatePrompts(update.version, isEnglish);
    const accepted = await dependencies.confirm({
      title: prompts.title,
      message: prompts.message,
      installLabel: prompts.installLabel,
      laterLabel: prompts.laterLabel,
    });
    if (!accepted) return "declined";

    await update.downloadAndInstall();
    await dependencies.notify({
      title: prompts.installedTitle,
      message: prompts.installedMessage,
    });
    return "installed";
  } catch (error) {
    if (updateDebugLogging) {
      console.debug("[tapy:updater] update check failed", error);
    }
    return "failed";
  } finally {
    if (update) {
      try {
        await update.close();
      } catch {
        // Releasing the handle is best effort; never mask the outcome.
      }
    }
  }
}
