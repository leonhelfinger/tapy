import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DESKTOP_UPDATE_DELAY_MS,
  resetDesktopUpdateScheduleForTests,
  scheduleDesktopUpdateCheck,
} from "@/lib/desktop/update-schedule";

afterEach(() => {
  resetDesktopUpdateScheduleForTests();
});

describe("scheduleDesktopUpdateCheck", () => {
  it("does nothing outside the Tauri shell", () => {
    const setTimer = vi.fn();
    const run = vi.fn();

    const scheduled = scheduleDesktopUpdateCheck({
      run,
      isDesktopApp: () => false,
      setTimer,
    });

    expect(scheduled).toBe(false);
    expect(setTimer).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("schedules once even when React Strict Mode runs the effect twice", () => {
    const setTimer = vi.fn();
    const run = vi.fn();

    const first = scheduleDesktopUpdateCheck({
      run,
      isDesktopApp: () => true,
      setTimer,
    });
    const second = scheduleDesktopUpdateCheck({
      run,
      isDesktopApp: () => true,
      setTimer,
    });

    expect(first).toBe(true);
    expect(second).toBe(false);
    expect(setTimer).toHaveBeenCalledTimes(1);
  });

  it("waits for the startup delay before running the check", () => {
    let fire = (): void => undefined;
    const run = vi.fn();

    scheduleDesktopUpdateCheck({
      run,
      isDesktopApp: () => true,
      setTimer: (callback, delayMs) => {
        expect(delayMs).toBe(DESKTOP_UPDATE_DELAY_MS);
        fire = callback;
      },
    });

    expect(run).not.toHaveBeenCalled();
    fire();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("only schedules again after an explicit test reset", () => {
    const setTimer = vi.fn();
    const run = vi.fn();
    const options = { run, isDesktopApp: () => true, setTimer };

    expect(scheduleDesktopUpdateCheck(options)).toBe(true);
    expect(scheduleDesktopUpdateCheck(options)).toBe(false);

    resetDesktopUpdateScheduleForTests();

    expect(scheduleDesktopUpdateCheck(options)).toBe(true);
    expect(setTimer).toHaveBeenCalledTimes(2);
  });
});
