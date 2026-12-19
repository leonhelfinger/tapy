/**
 * macOS Tauri folder adapter for Notebook. The JS fs/dialog packages are
 * imported lazily so the web build never executes or requires Tauri IPC.
 */
import {
  normalizeNotebookPath,
  NotebookAdapter,
  NotebookDirEntry,
  NotebookFileStat,
  NotebookRepository,
  type LoadedNotebook,
} from "@/lib/notebook/notebook-adapter";

export interface TauriFsLike {
  readTextFile(path: string): Promise<string>;
  writeTextFile(
    path: string,
    data: string,
    options?: { createNew?: boolean }
  ): Promise<void>;
  readDir(path: string): Promise<
    ReadonlyArray<{
      name: string;
      isFile: boolean;
      isDirectory: boolean;
      isSymlink?: boolean;
    }>
  >;
  mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
  remove(path: string, options?: { recursive?: boolean }): Promise<void>;
  rename(oldPath: string, newPath: string): Promise<void>;
  stat(path: string): Promise<{
    isFile: boolean;
    isDirectory: boolean;
    size: number;
    mtime: Date | null;
  }>;
  exists(path: string): Promise<boolean>;
}

export interface TauriDialogLike {
  open(options: {
    directory?: boolean;
    multiple?: boolean;
    title?: string;
    recursive?: boolean;
  }): Promise<string | string[] | null>;
}

export type TauriNotebookFsErrorCode =
  | "not-found"
  | "icloud-unavailable"
  | "permission-denied"
  | "already-exists"
  | "unknown";

export class TauriNotebookFsError extends Error {
  readonly code: TauriNotebookFsErrorCode;
  readonly path: string;
  readonly operation: string;
  readonly retryable: boolean;

  constructor(
    code: TauriNotebookFsErrorCode,
    path: string,
    operation: string,
    message: string
  ) {
    super(message);
    this.name = "TauriNotebookFsError";
    this.code = code;
    this.path = path;
    this.operation = operation;
    this.retryable = code === "icloud-unavailable";
  }
}

const ICLOUD_UNAVAILABLE_PATTERN =
  /dataless|icloud|ubiquit|not downloaded|evict|resource temporarily unavailable|temporarily unavailable|file provider|not available right now|eagain|errno\D*11\b|nscocoaerrordomain[^\d]*(?:256|257|4352)\b|(?:code|errno)\D*(?:256|257|4352)\b/i;

/** True when an iCloud/Dataless error indicates a temporary unavailability. */
export function isIcloudUnavailableMessage(message: string): boolean {
  return ICLOUD_UNAVAILABLE_PATTERN.test(message);
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    if (typeof record.message === "string") return record.message;
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error);
}

export function classifyTauriNotebookFsError(
  error: unknown,
  path: string,
  operation: string
): TauriNotebookFsError {
  const message = errorText(error);
  const codeValue =
    error && typeof error === "object"
      ? String((error as { code?: unknown }).code ?? "")
      : "";
  const combined = `${codeValue} ${message}`;
  let code: TauriNotebookFsErrorCode = "unknown";
  if (isIcloudUnavailableMessage(combined)) {
    code = "icloud-unavailable";
  } else if (
    /already exists|file exists|eexist|os error 17\b/i.test(combined)
  ) {
    code = "already-exists";
  } else if (
    /not found|no such file|does not exist|enoent|os error 2\b/i.test(combined)
  ) {
    code = "not-found";
  } else if (
    /permission|operation not permitted|eacces|eperm|os error 13\b/i.test(
      combined
    )
  ) {
    code = "permission-denied";
  }
  return new TauriNotebookFsError(code, path, operation, message);
}

let cachedFsModule: TauriFsLike | null = null;

async function loadTauriFsModule(): Promise<TauriFsLike> {
  if (cachedFsModule) return cachedFsModule;
  const fs = await import("@tauri-apps/plugin-fs");
  cachedFsModule = {
    readTextFile: fs.readTextFile,
    writeTextFile: fs.writeTextFile as TauriFsLike["writeTextFile"],
    readDir: fs.readDir,
    mkdir: fs.mkdir,
    remove: fs.remove,
    rename: fs.rename,
    stat: fs.stat,
    exists: fs.exists,
  };
  return cachedFsModule;
}

export function isTauriNotebookRuntime(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__
  );
}

export interface TauriNotebookAdapterOptions {
  readonly rootPath: string;
  /** Injection for unit tests; omitted in the app (lazy plugin-fs import). */
  readonly fs?: TauriFsLike;
  readonly now?: () => number;
  readonly randomSuffix?: () => string;
}

export class TauriNotebookAdapter implements NotebookAdapter {
  readonly rootPath: string;
  private readonly fsOverride: TauriFsLike | null;
  private readonly now: () => number;
  private readonly randomSuffix: () => string;

  constructor(options: TauriNotebookAdapterOptions) {
    const root = options.rootPath.replace(/\/+$/, "");
    if (!root) throw new Error("A notebook folder path is required");
    this.rootPath = root;
    this.fsOverride = options.fs ?? null;
    this.now = options.now ?? (() => Date.now());
    this.randomSuffix =
      options.randomSuffix ??
      (() => Math.random().toString(36).slice(2, 10).padEnd(8, "0"));
  }

  private async fsModule(): Promise<TauriFsLike> {
    return this.fsOverride ?? loadTauriFsModule();
  }

  private absolutePath(relativePath: string): string {
    const normalized = normalizeNotebookPath(relativePath);
    if (normalized === "") return this.rootPath;
    return `${this.rootPath}/${normalized}`;
  }

  private toFsError(
    path: string,
    operation: string,
    error: unknown
  ): TauriNotebookFsError {
    return classifyTauriNotebookFsError(error, path, operation);
  }

  private async ensureParent(absolutePath: string): Promise<void> {
    const lastSlash = absolutePath.lastIndexOf("/");
    if (lastSlash <= 0) return;
    const parent = absolutePath.slice(0, lastSlash);
    const fs = await this.fsModule();
    try {
      if (await fs.exists(parent)) return;
      await fs.mkdir(parent, { recursive: true });
    } catch (error) {
      const classified = this.toFsError(parent, "mkdir", error);
      // Another writer may have created the directory in the meantime.
      if (classified.code === "already-exists") return;
      throw classified;
    }
  }

  async readFile(path: string): Promise<string> {
    const absolute = this.absolutePath(path);
    const fs = await this.fsModule();
    try {
      return await fs.readTextFile(absolute);
    } catch (error) {
      throw this.toFsError(absolute, "readFile", error);
    }
  }

  /**
   * Atomic temp-file + rename in the same directory. If the adapter/plugin
   * cannot rename (e.g. a filesystem provider without rename support), it
   * retries with a direct write so the save is not lost.
   */
  async writeFileAtomic(path: string, content: string): Promise<void> {
    const normalized = normalizeNotebookPath(path);
    if (normalized === "") {
      throw new TauriNotebookFsError(
        "unknown",
        this.rootPath,
        "writeFileAtomic",
        "Cannot write to the notebook root"
      );
    }
    const absolute = this.absolutePath(normalized);
    const fs = await this.fsModule();
    await this.ensureParent(absolute);
    const tempPath = `${absolute}.tmp-${this.now()}-${this.randomSuffix()}`;
    try {
      await fs.writeTextFile(tempPath, content, { createNew: true });
    } catch (error) {
      try {
        await fs.remove(tempPath);
      } catch {
        // best-effort temp cleanup
      }
      throw this.toFsError(tempPath, "writeFileAtomic(temp)", error);
    }
    try {
      await fs.rename(tempPath, absolute);
      return;
    } catch (renameError) {
      try {
        await fs.remove(tempPath);
      } catch {
        // best-effort temp cleanup
      }
      // Fallback: direct write when rename is unavailable on the provider.
      try {
        await fs.writeTextFile(absolute, content);
      } catch (fallbackError) {
        throw this.toFsError(
          absolute,
          "writeFileAtomic",
          fallbackError ?? renameError
        );
      }
    }
  }

  async createFileExclusive(path: string, content: string): Promise<boolean> {
    const normalized = normalizeNotebookPath(path);
    const absolute = this.absolutePath(normalized);
    const fs = await this.fsModule();
    await this.ensureParent(absolute);
    try {
      await fs.writeTextFile(absolute, content, { createNew: true });
      return true;
    } catch (error) {
      const classified = this.toFsError(absolute, "createFileExclusive", error);
      if (classified.code === "already-exists") return false;
      throw classified;
    }
  }

  async deleteFile(path: string): Promise<void> {
    const absolute = this.absolutePath(path);
    const fs = await this.fsModule();
    try {
      await fs.remove(absolute);
    } catch (error) {
      const classified = this.toFsError(absolute, "deleteFile", error);
      if (classified.code === "not-found") return;
      throw classified;
    }
  }

  async listDir(path: string): Promise<ReadonlyArray<NotebookDirEntry>> {
    const normalized = normalizeNotebookPath(path);
    const absolute = this.absolutePath(normalized);
    const fs = await this.fsModule();
    try {
      const entries = await fs.readDir(absolute);
      return entries
        .map((entry) => {
          const entryPath =
            normalized === "" ? entry.name : `${normalized}/${entry.name}`;
          return {
            name: entry.name,
            path: entryPath,
            kind: entry.isDirectory
              ? ("directory" as const)
              : ("file" as const),
          };
        })
        .sort((left, right) =>
          left.name < right.name ? -1 : left.name > right.name ? 1 : 0
        );
    } catch (error) {
      const classified = this.toFsError(absolute, "listDir", error);
      if (classified.code === "not-found") return [];
      throw classified;
    }
  }

  async exists(path: string): Promise<boolean> {
    const absolute = this.absolutePath(path);
    const fs = await this.fsModule();
    try {
      return await fs.exists(absolute);
    } catch (error) {
      const classified = this.toFsError(absolute, "exists", error);
      if (classified.code === "not-found") return false;
      throw classified;
    }
  }

  async stat(path: string): Promise<NotebookFileStat | null> {
    const absolute = this.absolutePath(path);
    const fs = await this.fsModule();
    try {
      const info = await fs.stat(absolute);
      return {
        kind: info.isDirectory ? "directory" : "file",
        size: info.size,
        mtimeMs: info.mtime instanceof Date ? info.mtime.getTime() : 0,
      };
    } catch (error) {
      const classified = this.toFsError(absolute, "stat", error);
      if (classified.code === "not-found") return null;
      throw classified;
    }
  }
}

export function createTauriNotebookAdapter(
  options: TauriNotebookAdapterOptions
): TauriNotebookAdapter {
  return new TauriNotebookAdapter(options);
}

/* --------------------------------------------------------------------------
 * Native dialog + runtime fs-scope allowance
 * ------------------------------------------------------------------------ */

export async function allowTauriNotebookFolder(path: string): Promise<void> {
  if (!isTauriNotebookRuntime()) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("allow_notebook_folder", { path });
}

export async function pickNotebookFolder(
  options: {
    readonly dialog?: TauriDialogLike;
    readonly title?: string;
  } = {}
): Promise<string | null> {
  let dialog: TauriDialogLike;
  if (options.dialog) {
    dialog = options.dialog;
  } else {
    if (!isTauriNotebookRuntime()) return null;
    dialog = (await import("@tauri-apps/plugin-dialog")) as TauriDialogLike;
  }
  const selected = await dialog.open({
    directory: true,
    multiple: false,
    recursive: true,
    title: options.title ?? "Choose Notebook Folder",
  });
  if (selected === null) return null;
  const path = Array.isArray(selected) ? selected[0] : selected;
  return typeof path === "string" && path.length > 0 ? path : null;
}

/* --------------------------------------------------------------------------
 * External-change detection: window focus + lightweight polling
 * ------------------------------------------------------------------------ */

export interface NotebookFolderMonitorResult {
  readonly status: "ok" | "unavailable" | "error";
  readonly changed: boolean;
  readonly retryable: boolean;
  readonly code?: string;
  readonly message?: string;
  readonly notebook?: LoadedNotebook;
}

export interface NotebookFolderMonitorOptions {
  readonly intervalMs?: number;
  readonly onResult?: (result: NotebookFolderMonitorResult) => void;
}

function notebookSignature(notebook: LoadedNotebook): string {
  return JSON.stringify({
    notes: notebook.notes.map((note) => ({
      id: note.id,
      title: note.title,
      body: note.body,
      updatedAt: note.updatedAt,
      folder: note.folder,
      tags: note.tags,
      pinned: note.pinned,
      trashed: note.trashed,
    })),
    trashed: notebook.trashedNotes.map((note) => ({
      id: note.id,
      title: note.title,
      body: note.body,
      updatedAt: note.updatedAt,
    })),
    tombstones: notebook.tombstones,
    conflicts: notebook.conflicts.map((conflict) => conflict.path),
  });
}

/**
 * Polls the notebook folder on window focus, visibility change and a light
 * interval. A successful load replaces the cached snapshot; an iCloud
 * unavailable/error result leaves the previous snapshot intact and is
 * reported as retryable instead of being interpreted as a deletion.
 */
export class NotebookFolderMonitor {
  private readonly repository: NotebookRepository;
  private readonly intervalMs: number;
  private readonly onResult:
    ((result: NotebookFolderMonitorResult) => void) | null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listening = false;
  private signature: string | null = null;
  private inFlight: Promise<NotebookFolderMonitorResult> | null = null;

  constructor(
    repository: NotebookRepository,
    options: NotebookFolderMonitorOptions = {}
  ) {
    this.repository = repository;
    this.intervalMs = options.intervalMs ?? 15_000;
    this.onResult = options.onResult ?? null;
  }

  private readonly handleFocus = (): void => {
    void this.poll();
  };

  private readonly handleVisibility = (): void => {
    if (
      typeof document === "undefined" ||
      document.visibilityState === "visible"
    ) {
      void this.poll();
    }
  };

  /** Establishes the comparison baseline for the first poll (e.g. at activation). */
  seed(notebook: LoadedNotebook): void {
    this.signature = notebookSignature(notebook);
  }

  start(): void {
    if (this.listening) return;
    this.listening = true;
    if (typeof window !== "undefined") {
      window.addEventListener("focus", this.handleFocus);
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.handleVisibility);
    }
    this.timer = setInterval(() => {
      void this.poll();
    }, this.intervalMs);
  }

  stop(): void {
    if (!this.listening) return;
    this.listening = false;
    if (typeof window !== "undefined") {
      window.removeEventListener("focus", this.handleFocus);
    }
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.handleVisibility);
    }
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async poll(): Promise<NotebookFolderMonitorResult> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.doPoll().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private emit(
    result: NotebookFolderMonitorResult
  ): NotebookFolderMonitorResult {
    this.onResult?.(result);
    return result;
  }

  private async doPoll(): Promise<NotebookFolderMonitorResult> {
    const loaded = await this.repository.loadNotebook();
    if (!loaded.ok) {
      const retryable =
        loaded.error.code === "unavailable" ||
        isIcloudUnavailableMessage(loaded.error.message);
      return this.emit({
        status: retryable ? "unavailable" : "error",
        changed: false,
        retryable,
        code: loaded.error.code,
        message: loaded.error.message,
      });
    }
    const signature = notebookSignature(loaded.notebook);
    const changed = this.signature !== null && signature !== this.signature;
    this.signature = signature;
    return this.emit({
      status: "ok",
      changed,
      retryable: false,
      notebook: loaded.notebook,
    });
  }
}
