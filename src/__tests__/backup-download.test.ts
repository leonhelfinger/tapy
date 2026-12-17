import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildBackupFileName,
  triggerBackupDownload,
} from "@/components/settings/preferences-pages";
import {
  type DesktopBackend,
  type SaveFileOptions,
  setDesktopBackendForTesting,
} from "@/lib/desktop/desktop-bridge";
import { createTranslator } from "@/lib/i18n";
import type { TapySettings } from "@/lib/settings-store";

const updateSettings = vi.fn();
const showToast = vi.fn();

vi.mock("@/components/ui/toast", () => ({
  showToast: (...args: unknown[]) => showToast(...args),
}));

vi.mock("@/lib/settings-store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/settings-store")>();
  return { ...actual, updateSettings: (...args: unknown[]) => updateSettings(...args) };
});

function makeBackend(
  saveFile: DesktopBackend["saveFile"],
  desktop = true
): DesktopBackend {
  return {
    isDesktop: () => desktop,
    isMacOS: () => true,
    minimizeWindow: async () => {},
    maximizeWindow: async () => {},
    closeWindow: async () => {},
    saveFile,
    systemInfo: async () => ({ os: "macos", version: null }),
    openExternal: async () => {},
    listen: async () => () => {},
    emit: async () => {},
  };
}

const settings = { language: "de" } as unknown as TapySettings;
const sheets = [
  { id: "sheet-1", title: "Sheet 1", content: "24 * 7", updatedAt: 1 },
];

afterEach(() => {
  setDesktopBackendForTesting(null);
  updateSettings.mockClear();
  showToast.mockClear();
  vi.unstubAllGlobals();
});

describe("backup download", () => {
  it("writes the backup through the native dialog in the desktop app", async () => {
    const saveFile = vi.fn<(options: SaveFileOptions) => Promise<string | null>>(
      async () => "/Users/me/Downloads/tapy-backup.json"
    );
    setDesktopBackendForTesting(makeBackend(saveFile));

    // English settings, damit der Test beweist, dass der Titel aus `t` kommt.
    await triggerBackupDownload(sheets, {
      ...settings,
      language: "en",
    } as TapySettings);

    expect(saveFile).toHaveBeenCalledTimes(1);
    const options = saveFile.mock.calls[0][0];
    expect(options.title).toBe(
      createTranslator("en")("settings.general.backupSaveTitle")
    );
    expect(options.title).not.toBe("Sicherung speichern");
    expect(options.extension).toBe("json");
    expect(options.defaultName).toBe(buildBackupFileName());
    expect(options.content).toContain('"content": "24 * 7"');
    expect(updateSettings).toHaveBeenCalledWith({
      lastBackupAt: expect.any(Number),
    });
  });

  it("does not record a backup when the user cancels the dialog", async () => {
    const saveFile = vi.fn<(options: SaveFileOptions) => Promise<string | null>>(
      async () => null
    );
    setDesktopBackendForTesting(makeBackend(saveFile));

    await triggerBackupDownload(sheets, settings);

    expect(saveFile).toHaveBeenCalledTimes(1);
    expect(updateSettings).not.toHaveBeenCalled();
  });

  it("names the file after the local day, not the UTC day", () => {
    // 00:30 Ortszeit ist in UTC noch der Vortag.
    const earlyMorning = new Date(2026, 0, 5, 0, 30, 0);
    expect(buildBackupFileName(earlyMorning)).toBe("tapy-backup-2026-01-05");
    expect(buildBackupFileName(new Date(2026, 10, 9, 23, 59, 0))).toBe(
      "tapy-backup-2026-11-09"
    );
  });

  it("keeps the browser download path on the web", async () => {
    const created: string[] = [];
    const anchors: Array<{ download: string; href: string; click: () => void }> =
      [];
    const originalUrl = globalThis.URL;
    vi.stubGlobal("URL", {
      ...originalUrl,
      createObjectURL: () => "blob:tapy",
      revokeObjectURL: (url: string) => created.push(url),
    });
    vi.stubGlobal("document", {
      createElement: () => {
        const anchor = {
          download: "",
          href: "",
          click: () => created.push("clicked"),
        };
        anchors.push(anchor);
        return anchor;
      },
    });
    setDesktopBackendForTesting(makeBackend(async () => null, false));

    await triggerBackupDownload(sheets, settings);

    expect(anchors[0].download).toBe(`${buildBackupFileName()}.json`);
    expect(created).toContain("clicked");
    expect(updateSettings).toHaveBeenCalledWith({
      lastBackupAt: expect.any(Number),
    });
  });

  it("shows a toast and records nothing when writing the backup fails", async () => {
    const saveFile = vi.fn<(options: SaveFileOptions) => Promise<string | null>>(
      async () => {
        throw new Error("disk full");
      }
    );
    setDesktopBackendForTesting(makeBackend(saveFile));

    await triggerBackupDownload(sheets, settings);

    expect(saveFile).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith(
      createTranslator("de")("settings.general.backupFailed")
    );
    expect(updateSettings).not.toHaveBeenCalled();
  });
});
