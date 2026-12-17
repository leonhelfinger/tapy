export interface SaveFileOptions {
  readonly title?: string;
  readonly defaultName: string;
  readonly content: string;
  readonly extension: string;
}

export interface SystemInfo {
  /** Plattform-Kennung des Systems, z. B. "macos". */
  readonly os: string;
  /** Systemversion, z. B. "15.1"; `null`, wenn das System sie nicht liefert. */
  readonly version: string | null;
}

export interface DesktopBackend {
  isDesktop(): boolean;
  isMacOS(): boolean;
  minimizeWindow(): Promise<void>;
  maximizeWindow(): Promise<void>;
  closeWindow(): Promise<void>;
  saveFile(options: SaveFileOptions): Promise<string | null>;
  systemInfo(): Promise<SystemInfo>;
  openExternal(url: string): Promise<void>;
  listen<T>(event: string, handler: (payload: T) => void): Promise<() => void>;
  emit(event: string, payload?: unknown): Promise<void>;
}

class TauriNativeBackend implements DesktopBackend {
  isDesktop(): boolean {
    if (typeof window === "undefined") return false;
    return Boolean(
      (window as unknown as { __TAURI_INTERNALS__?: unknown })
        .__TAURI_INTERNALS__
    );
  }

  isMacOS(): boolean {
    if (typeof navigator === "undefined") return false;
    return /macintosh|mac os x/i.test(navigator.userAgent);
  }

  async minimizeWindow(): Promise<void> {
    if (!this.isDesktop()) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().minimize();
  }

  async maximizeWindow(): Promise<void> {
    if (!this.isDesktop()) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().toggleMaximize();
  }

  async closeWindow(): Promise<void> {
    if (!this.isDesktop()) return;
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().close();
  }

  async saveFile(options: SaveFileOptions): Promise<string | null> {
    if (!this.isDesktop()) return null;
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<string | null>("save_file_native", {
      title: options.title ?? "Save File",
      defaultName: options.defaultName,
      content: options.content,
      extension: options.extension,
    });
  }

  async systemInfo(): Promise<SystemInfo> {
    if (!this.isDesktop()) {
      return { os: "browser", version: null };
    }
    const { invoke } = await import("@tauri-apps/api/core");
    return invoke<SystemInfo>("system_info");
  }

  async openExternal(url: string): Promise<void> {
    if (!this.isDesktop()) {
      if (typeof window !== "undefined") window.open(url, "_blank", "noreferrer");
      return;
    }
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("open_external", { url });
  }

  async listen<T>(
    event: string,
    handler: (payload: T) => void
  ): Promise<() => void> {
    if (!this.isDesktop()) return () => {};
    const { listen } = await import("@tauri-apps/api/event");
    const unlistenFn = await listen<T>(event, (ev) => handler(ev.payload));
    return unlistenFn;
  }

  async emit(event: string, payload?: unknown): Promise<void> {
    if (!this.isDesktop()) return;
    const { emit } = await import("@tauri-apps/api/event");
    await emit(event, payload);
  }
}

let activeBackend: DesktopBackend = new TauriNativeBackend();

export function setDesktopBackendForTesting(
  backend: DesktopBackend | null
): void {
  activeBackend = backend ?? new TauriNativeBackend();
}

export function isDesktop(): boolean {
  return activeBackend.isDesktop();
}

export function isMacOS(): boolean {
  return activeBackend.isMacOS();
}

export async function minimizeWindow(): Promise<void> {
  await activeBackend.minimizeWindow();
}

export async function maximizeWindow(): Promise<void> {
  await activeBackend.maximizeWindow();
}

export async function closeWindow(): Promise<void> {
  await activeBackend.closeWindow();
}

export async function saveFileNative(
  options: SaveFileOptions
): Promise<string | null> {
  return activeBackend.saveFile(options);
}

export async function getSystemInfo(): Promise<SystemInfo> {
  return activeBackend.systemInfo();
}

export async function openExternal(url: string): Promise<void> {
  await activeBackend.openExternal(url);
}

export function listenDesktopEvent<T>(
  event: string,
  handler: (payload: T) => void
): () => void {
  let isSubscribed = true;
  let unlistenFn: (() => void) | null = null;

  void activeBackend.listen<T>(event, handler).then((fn) => {
    if (!isSubscribed) {
      fn();
    } else {
      unlistenFn = fn;
    }
  });

  return () => {
    isSubscribed = false;
    if (unlistenFn) {
      unlistenFn();
      unlistenFn = null;
    }
  };
}
