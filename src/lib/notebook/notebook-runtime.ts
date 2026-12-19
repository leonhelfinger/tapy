/**
 * Capability detection for the three Notebook runtimes. No Tauri JS module is
 * imported at top level and no picker is invoked here — this is purely a
 * synchronous feature check used by the session and Settings UI.
 */

export type NotebookRuntimeKind = "tauri" | "fsa" | "indexeddb";
export type NotebookFolderAccess = "tauri" | "fsa" | "none";

export interface NotebookRuntimeCapabilities {
  readonly kind: NotebookRuntimeKind;
  readonly folderAccess: NotebookFolderAccess;
  readonly supportsZip: boolean;
  readonly browserStorage: boolean;
}

interface WindowLike {
  readonly __TAURI_INTERNALS__?: unknown;
  readonly showDirectoryPicker?: unknown;
}

function currentWindow(): WindowLike | undefined {
  if (typeof window === "undefined") return undefined;
  return window as unknown as WindowLike;
}

export function isTauriRuntimeWindow(
  win: WindowLike | undefined = currentWindow()
): boolean {
  return Boolean(win && win.__TAURI_INTERNALS__);
}

/**
 * Chromium's File System Access picker. Detect the method itself (not just
 * the property) so a mocked/removed picker in headless or privacy-restricted
 * environments falls back cleanly to IndexedDB.
 */
export function isFileSystemAccessSupported(
  win: WindowLike | undefined = currentWindow()
): boolean {
  return Boolean(
    win &&
    "showDirectoryPicker" in win &&
    typeof win.showDirectoryPicker === "function"
  );
}

export function detectNotebookRuntimeCapabilities(
  win: WindowLike | undefined = currentWindow()
): NotebookRuntimeCapabilities {
  if (isTauriRuntimeWindow(win)) {
    return {
      kind: "tauri",
      folderAccess: "tauri",
      supportsZip: false,
      browserStorage: false,
    };
  }
  if (isFileSystemAccessSupported(win)) {
    return {
      kind: "fsa",
      folderAccess: "fsa",
      supportsZip: true,
      browserStorage: true,
    };
  }
  return {
    kind: "indexeddb",
    folderAccess: "none",
    supportsZip: true,
    browserStorage: true,
  };
}
