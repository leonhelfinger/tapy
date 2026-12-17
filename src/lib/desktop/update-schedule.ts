import { isDesktop } from "@/lib/desktop/desktop-bridge";

/** Delay so the first paint and the editor are ready before the update check. */
export const DESKTOP_UPDATE_DELAY_MS = 5000;

let hasScheduledThisSession = false;

export interface DesktopUpdateScheduleOptions {
  readonly run: () => void | Promise<void>;
  readonly delayMs?: number;
  readonly isDesktopApp?: () => boolean;
  readonly setTimer?: (callback: () => void, delayMs: number) => unknown;
}

/**
 * Schedules the one update check of this app session.
 *
 * The once-per-session marker lives at module level on purpose: React Strict
 * Mode runs the effect twice (setup → cleanup → setup), and a ref reset by the
 * first cleanup would either skip the check or schedule it twice. The timer is
 * intentionally not cancelled on unmount, so an early shell remount cannot
 * drop the check either.
 */
export function scheduleDesktopUpdateCheck(
  options: DesktopUpdateScheduleOptions
): boolean {
  if (hasScheduledThisSession) return false;

  const isDesktopApp = options.isDesktopApp ?? isDesktop;
  if (!isDesktopApp()) return false;

  hasScheduledThisSession = true;
  const setTimer =
    options.setTimer ??
    ((callback: () => void, delayMs: number) => setTimeout(callback, delayMs));

  setTimer(() => {
    void options.run();
  }, options.delayMs ?? DESKTOP_UPDATE_DELAY_MS);

  return true;
}

/** Test hook: allows the next test to schedule again. */
export function resetDesktopUpdateScheduleForTests(): void {
  hasScheduledThisSession = false;
}
