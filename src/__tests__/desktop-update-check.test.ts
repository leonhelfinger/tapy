import { describe, expect, it, vi } from "vitest";
import {
  performDesktopUpdateCheck,
  type DesktopUpdateDialogOptions,
} from "@/lib/desktop/update-check";

interface FakeUpdate {
  readonly version: string;
  readonly close: () => Promise<void>;
  readonly downloadAndInstall: () => Promise<void>;
}

function createUpdate(overrides: Partial<FakeUpdate> = {}): FakeUpdate {
  return {
    version: "1.0.1",
    close: vi.fn(async () => undefined),
    downloadAndInstall: vi.fn(async () => undefined),
    ...overrides,
  };
}

function dependencies() {
  return {
    confirm: vi.fn(
      async ({ message }: DesktopUpdateDialogOptions) => message.length > 0
    ),
    notify: vi.fn(async () => undefined),
  };
}

function decliningDependencies() {
  return {
    confirm: vi.fn(async ({ message }: DesktopUpdateDialogOptions) => {
      void message;
      return false;
    }),
    notify: vi.fn(async () => undefined),
  };
}

const loadUpdater = (update: FakeUpdate | null) => async () =>
  ({
    check: async () => update,
  }) as unknown as typeof import("@tauri-apps/plugin-updater");

describe("performDesktopUpdateCheck", () => {
  it("installs only after confirmation and then notifies once", async () => {
    const update = createUpdate();
    const deps = dependencies();

    const outcome = await performDesktopUpdateCheck(
      false,
      deps,
      loadUpdater(update) as never
    );

    expect(outcome).toBe("installed");
    expect(deps.confirm).toHaveBeenCalledTimes(1);
    expect(deps.confirm.mock.calls[0][0].message).toContain("1.0.1");
    expect(update.downloadAndInstall).toHaveBeenCalledTimes(1);
    expect(deps.notify).toHaveBeenCalledTimes(1);
    expect(update.close).toHaveBeenCalledTimes(1);
  });

  it("closes the update without installing when the user declines", async () => {
    const update = createUpdate();
    const deps = decliningDependencies();

    const outcome = await performDesktopUpdateCheck(
      true,
      deps,
      loadUpdater(update) as never
    );

    expect(outcome).toBe("declined");
    expect(update.close).toHaveBeenCalledTimes(1);
    expect(update.downloadAndInstall).not.toHaveBeenCalled();
    expect(deps.notify).not.toHaveBeenCalled();
  });

  it("returns no-update without confirmation when nothing is published", async () => {
    const deps = dependencies();

    const outcome = await performDesktopUpdateCheck(
      false,
      deps,
      loadUpdater(null) as never
    );

    expect(outcome).toBe("no-update");
    expect(deps.confirm).not.toHaveBeenCalled();
  });

  it("stays silent when the signature check rejects the download", async () => {
    const update = createUpdate({
      downloadAndInstall: vi.fn(async () => {
        throw new Error("signature verification failed");
      }),
    });
    const deps = dependencies();
    const consoleError = vi.spyOn(console, "error");
    const consoleWarn = vi.spyOn(console, "warn");
    const consoleDebug = vi.spyOn(console, "debug");

    const outcome = await performDesktopUpdateCheck(
      false,
      deps,
      loadUpdater(update) as never
    );

    expect(outcome).toBe("failed");
    expect(deps.notify).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(consoleWarn).not.toHaveBeenCalled();
    expect(consoleDebug).not.toHaveBeenCalled();
    expect(update.close).toHaveBeenCalledTimes(1);
  });

  it("stays silent when the check itself fails (offline or empty manifest)", async () => {
    const deps = dependencies();
    const failingLoader = async () => {
      throw new Error("network unreachable");
    };

    const outcome = await performDesktopUpdateCheck(
      false,
      deps,
      failingLoader as never
    );

    expect(outcome).toBe("failed");
    expect(deps.confirm).not.toHaveBeenCalled();
    expect(deps.notify).not.toHaveBeenCalled();
  });
});
