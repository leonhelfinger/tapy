import { describe, expect, it } from "vitest";
import {
  detectNotebookRuntimeCapabilities,
  isFileSystemAccessSupported,
  isTauriRuntimeWindow,
} from "@/lib/notebook/notebook-runtime";

describe("Notebook Phase 4/5 — runtime capability detection", () => {
  it("prefers Tauri when the Tauri runtime marker is present", () => {
    const caps = detectNotebookRuntimeCapabilities({
      __TAURI_INTERNALS__: {},
      showDirectoryPicker: () => undefined,
    });
    expect(caps).toEqual({
      kind: "tauri",
      folderAccess: "tauri",
      supportsZip: false,
      browserStorage: false,
    });
    expect(isTauriRuntimeWindow({ __TAURI_INTERNALS__: {} })).toBe(true);
  });

  it("detects Chromium File System Access only when the picker is a function", () => {
    expect(
      isFileSystemAccessSupported({ showDirectoryPicker: () => undefined })
    ).toBe(true);
    expect(
      detectNotebookRuntimeCapabilities({
        showDirectoryPicker: () => undefined,
      })
    ).toEqual({
      kind: "fsa",
      folderAccess: "fsa",
      supportsZip: true,
      browserStorage: true,
    });
    expect(
      isFileSystemAccessSupported({ showDirectoryPicker: undefined })
    ).toBe(false);
    expect(isFileSystemAccessSupported({})).toBe(false);
    expect(isFileSystemAccessSupported(undefined)).toBe(false);
  });

  it("falls back to IndexedDB for Safari/Firefox/mobile-style windows", () => {
    expect(detectNotebookRuntimeCapabilities({})).toEqual({
      kind: "indexeddb",
      folderAccess: "none",
      supportsZip: true,
      browserStorage: true,
    });
    // No window at all is also the honest non-folder fallback.
    expect(detectNotebookRuntimeCapabilities(undefined).kind).toBe("indexeddb");
  });
});
