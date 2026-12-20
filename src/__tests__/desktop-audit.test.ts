import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  isDesktop,
  isMacOS,
  saveFileNative,
  listenDesktopEvent,
  setDesktopBackendForTesting,
  DesktopBackend,
} from "@/lib/desktop/desktop-bridge";

describe("Audit 5: Desktop Architecture & Native OS Integration Suite", () => {
  beforeEach(() => {
    setDesktopBackendForTesting(null);
  });

  afterEach(() => {
    setDesktopBackendForTesting(null);
    vi.restoreAllMocks();
  });

  it("ensures default web environment reports isDesktop() === false", () => {
    expect(isDesktop()).toBe(false);
  });

  it("supports mock backend injection via setDesktopBackendForTesting", async () => {
    const mockSave = vi.fn().mockResolvedValue("/tmp/test.tapy");
    const mockEmit = vi.fn().mockResolvedValue(undefined);
    const mockListen = vi.fn().mockResolvedValue(() => {});

    const mockBackend: DesktopBackend = {
      isDesktop: () => true,
      isMacOS: () => true,
      minimizeWindow: vi.fn().mockResolvedValue(undefined),
      maximizeWindow: vi.fn().mockResolvedValue(undefined),
      closeWindow: vi.fn().mockResolvedValue(undefined),
      saveFile: mockSave,
      systemInfo: vi.fn().mockResolvedValue({ os: "macos", version: "15.1" }),
      openExternal: vi.fn().mockResolvedValue(undefined),
      listen: mockListen,
      emit: mockEmit,
    };

    setDesktopBackendForTesting(mockBackend);

    expect(isDesktop()).toBe(true);
    expect(isMacOS()).toBe(true);

    const savedPath = await saveFileNative({
      title: "Save Sheet",
      defaultName: "budget",
      content: "salary = 5000",
      extension: "tapy",
    });

    expect(savedPath).toBe("/tmp/test.tapy");
    expect(mockSave).toHaveBeenCalledWith({
      title: "Save Sheet",
      defaultName: "budget",
      content: "salary = 5000",
      extension: "tapy",
    });
  });

  it("verifies listenDesktopEvent cancellation guard prevents zombie listeners", async () => {
    let unlistenCalled = false;
    const fakeUnlisten = vi.fn(() => {
      unlistenCalled = true;
    });

    let resolveListenPromise!: (fn: () => void) => void;
    const pendingListenPromise = new Promise<() => void>((resolve) => {
      resolveListenPromise = resolve;
    });

    const mockBackend: DesktopBackend = {
      isDesktop: () => true,
      isMacOS: () => true,
      minimizeWindow: vi.fn(),
      maximizeWindow: vi.fn(),
      closeWindow: vi.fn(),
      saveFile: vi.fn(),
      systemInfo: vi.fn(),
      openExternal: vi.fn(),
      listen: vi.fn().mockReturnValue(pendingListenPromise),
      emit: vi.fn(),
    };

    setDesktopBackendForTesting(mockBackend);

    const unlisten = listenDesktopEvent("menu-new-sheet", vi.fn());

    // Immediate unmount while promise is pending
    unlisten();

    // Now the native listen resolves after unmount
    resolveListenPromise(fakeUnlisten);
    await pendingListenPromise;

    // Cancellation guard immediately deregistrers the listener
    expect(fakeUnlisten).toHaveBeenCalledTimes(1);
    expect(unlistenCalled).toBe(true);
  });

  it("parses dropped file titles correctly without extension", () => {
    const sanitizeTitle = (fileName: string): string =>
      fileName.replace(/\.[^/.]+$/, "");

    expect(sanitizeTitle("monthly_plan.tapy")).toBe("monthly_plan");
    expect(sanitizeTitle("notes.2026.final.txt")).toBe("notes.2026.final");
    expect(sanitizeTitle("financial-overview.md")).toBe("financial-overview");
    expect(sanitizeTitle("no_extension")).toBe("no_extension");
  });

  it("validates tauri.conf.json configuration for macOS overlay titlebar & CSP", () => {
    const configPath = path.resolve(process.cwd(), "src-tauri/tauri.conf.json");
    expect(fs.existsSync(configPath)).toBe(true);

    const raw = fs.readFileSync(configPath, "utf8");
    const conf = JSON.parse(raw);

    const mainWindow = conf.app?.windows?.find(
      (w: { label: string }) => w.label === "main"
    );
    expect(mainWindow).toBeDefined();
    expect(mainWindow.titleBarStyle).toBe("Overlay");
    expect(mainWindow.hiddenTitle).toBe(true);
    expect(mainWindow.backgroundColor).toBe("#08090A");

    // Content Security Policy check
    const csp = conf.app?.security?.csp;
    expect(typeof csp).toBe("string");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("tauri:");

    // File associations check
    const fileAssoc = conf.bundle?.fileAssociations;
    expect(Array.isArray(fileAssoc)).toBe(true);
    const tapyAssoc = fileAssoc.find(
      (fa: { ext: string[] }) => fa.ext && fa.ext.includes("tapy")
    );
    expect(tapyAssoc).toBeDefined();
    expect(tapyAssoc.role).toBe("Editor");

    // Notebook keeps its manifest, history and trash inside the hidden
    // `.tapy` folder. Tauri's fs plugin defaults to requiring a literal
    // leading dot on Unix, which makes the runtime-allowed Notebook folder
    // pattern miss `.tapy/**` and every read fail with "forbidden path".
    // This must stay off for Notebook folders to be readable.
    expect(conf.plugins?.fs?.requireLiteralLeadingDot).toBe(false);
  });

  it("validates src-tauri/capabilities/default.json ACL permissions", () => {
    const capPath = path.resolve(
      process.cwd(),
      "src-tauri/capabilities/default.json"
    );
    expect(fs.existsSync(capPath)).toBe(true);

    const raw = fs.readFileSync(capPath, "utf8");
    const cap = JSON.parse(raw);

    expect(cap.windows).toContain("main");
    expect(cap.permissions).toContain("core:default");
    expect(cap.permissions).toContain("core:window:default");
    expect(cap.permissions).toContain("dialog:default");
    expect(cap.permissions).toContain("global-shortcut:default");
    expect(cap.permissions).toContain("window-state:default");
  });
});
