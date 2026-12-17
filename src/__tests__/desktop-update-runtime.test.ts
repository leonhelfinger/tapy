import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  runDesktopUpdateCheck,
  type DesktopUpdateRuntimeDependencies,
} from "@/lib/desktop/update-runtime";
import type { DesktopUpdateDependencies } from "@/lib/desktop/update-check";
import {
  resetDesktopUpdateScheduleForTests,
  scheduleDesktopUpdateCheck,
} from "@/lib/desktop/update-schedule";

afterEach(() => {
  resetDesktopUpdateScheduleForTests();
});

describe("runDesktopUpdateCheck", () => {
  it("schedules exactly one check and maps confirm/notify to the dialog plugin", async () => {
    const ask = vi.fn(async () => true);
    const showMessage = vi.fn(async () => undefined);
    const loadDialog = async () =>
      ({
        ask,
        message: showMessage,
      }) as unknown as typeof import("@tauri-apps/plugin-dialog");

    let scheduled: { run: () => Promise<unknown> } | undefined;
    const schedule = vi.fn((options: { run: () => Promise<unknown> }) => {
      scheduled = options;
      return true;
    });

    let captured: DesktopUpdateDependencies | undefined;
    const perform = vi.fn(
      async (_isEnglish: boolean, dependencies: DesktopUpdateDependencies) => {
        captured = dependencies;
        return "installed" as const;
      }
    );

    const dependencies: DesktopUpdateRuntimeDependencies = {
      schedule: schedule as never,
      perform: perform as never,
      loadDialog,
    };

    expect(runDesktopUpdateCheck(false, dependencies)).toBe(true);
    expect(schedule).toHaveBeenCalledTimes(1);

    await scheduled?.run();
    expect(perform).toHaveBeenCalledTimes(1);
    expect(perform).toHaveBeenCalledWith(false, expect.any(Object));
    void scheduled;

    await captured?.confirm({
      title: "Update verfügbar",
      message: "Version 1.0.2",
      installLabel: "Installieren",
      laterLabel: "Später",
    });
    expect(ask).toHaveBeenCalledWith("Version 1.0.2", {
      title: "Update verfügbar",
      kind: "info",
      okLabel: "Installieren",
      cancelLabel: "Später",
    });

    await captured?.notify({
      title: "Update installiert",
      message: "Neu starten für Version 1.0.2",
    });
    expect(showMessage).toHaveBeenCalledWith("Neu starten für Version 1.0.2", {
      title: "Update installiert",
      kind: "info",
    });
  });

  it("uses the real scheduler once per session, also through the hook wiring", () => {
    const setTimer = vi.fn();
    const dependencies: DesktopUpdateRuntimeDependencies = {
      schedule: (options) =>
        scheduleDesktopUpdateCheck({
          ...options,
          isDesktopApp: () => true,
          setTimer,
        }),
      perform: async () => "no-update",
    };

    expect(runDesktopUpdateCheck(true, dependencies)).toBe(true);
    expect(runDesktopUpdateCheck(true, dependencies)).toBe(false);
    expect(setTimer).toHaveBeenCalledTimes(1);
  });

  it("never schedules outside the Tauri shell", () => {
    const setTimer = vi.fn();
    const dependencies: DesktopUpdateRuntimeDependencies = {
      schedule: (options) =>
        scheduleDesktopUpdateCheck({
          ...options,
          isDesktopApp: () => false,
          setTimer,
        }),
      perform: async () => "no-update",
    };

    expect(runDesktopUpdateCheck(true, dependencies)).toBe(false);
    expect(setTimer).not.toHaveBeenCalled();
  });

  it("reads the language when the delayed check actually runs, not at schedule time", async () => {
    let isEnglish = false;
    let scheduled: { run: () => Promise<unknown> } | undefined;
    const perform = vi.fn(async () => "no-update" as const);

    runDesktopUpdateCheck(() => isEnglish, {
      schedule: (options) => {
        scheduled = options as { run: () => Promise<unknown> };
        return true;
      },
      perform: perform as never,
    });

    isEnglish = true;
    await scheduled?.run();

    expect(perform).toHaveBeenCalledWith(true, expect.any(Object));
  });

  it("only the hook calls the runtime wiring, without a local once-guard", () => {
    const hookSource = readFileSync(
      path.join(process.cwd(), "src/hooks/use-desktop-updates.ts"),
      "utf8"
    );

    const runtimeCalls = hookSource.match(/runDesktopUpdateCheck\(/g) ?? [];
    expect(runtimeCalls).toHaveLength(1);
    expect(hookSource).toContain("() => isEnglishRef.current");
    expect(hookSource).not.toContain("hasCheckedRef");
    expect(hookSource).not.toContain("useRef(false)");
    expect(hookSource).not.toContain("useState");
    expect(hookSource).not.toContain("clearTimeout");
    expect(hookSource).not.toContain("setTimeout");
  });
});
