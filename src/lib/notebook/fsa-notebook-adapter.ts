/**
 * Chromium File System Access adapter for Notebook. Handles are persisted in
 * IndexedDB (structured-cloneable) and permission is queried explicitly so a
 * reload can show "Reconnect folder" instead of throwing or clearing state.
 */
import {
  normalizeNotebookPath,
  type NotebookAdapter,
  type NotebookDirEntry,
  type NotebookFileStat,
} from "@/lib/notebook/notebook-adapter";
import {
  clearFsaDirectoryHandle,
  loadFsaDirectoryHandle,
  saveFsaDirectoryHandle,
} from "@/lib/notebook/notebook-browser-store";
import { isFileSystemAccessSupported } from "@/lib/notebook/notebook-runtime";

export type FsaPermissionMode = "read" | "readwrite";
export type FsaPermissionState = "granted" | "prompt" | "denied";

export interface FsaWritableLike {
  write(data: string): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
}

export interface FsaFileLike {
  readonly name: string;
  readonly size: number;
  readonly lastModified: number;
  text(): Promise<string>;
}

export interface FsaFileHandleLike {
  readonly kind?: "file";
  readonly name: string;
  getFile(): Promise<FsaFileLike>;
  createWritable(options?: {
    keepExistingData?: boolean;
  }): Promise<FsaWritableLike>;
}

export interface FsaDirectoryHandleLike {
  readonly kind?: "directory";
  readonly name: string;
  getDirectoryHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<FsaDirectoryHandleLike>;
  getFileHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<FsaFileHandleLike>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
  queryPermission?(options?: {
    mode?: FsaPermissionMode;
  }): Promise<FsaPermissionState>;
  requestPermission?(options?: {
    mode?: FsaPermissionMode;
  }): Promise<FsaPermissionState>;
  values?(): AsyncIterable<FsaFileHandleLike | FsaDirectoryHandleLike>;
  entries?(): AsyncIterable<
    [string, FsaFileHandleLike | FsaDirectoryHandleLike]
  >;
}

export type FsaShowDirectoryPicker = (options?: {
  id?: string;
  mode?: FsaPermissionMode;
}) => Promise<FsaDirectoryHandleLike>;

export type FsaNotebookErrorCode =
  | "not-found"
  | "not-directory"
  | "permission-denied"
  | "permission-prompt"
  | "invalid-path"
  | "unknown";

export class FsaNotebookError extends Error {
  readonly code: FsaNotebookErrorCode;
  readonly path: string;
  readonly operation: string;
  readonly retryable: boolean;

  constructor(
    code: FsaNotebookErrorCode,
    path: string,
    operation: string,
    message: string
  ) {
    super(message);
    this.name = "FsaNotebookError";
    this.code = code;
    this.path = path;
    this.operation = operation;
    this.retryable =
      code === "permission-denied" || code === "permission-prompt";
  }
}

function errorName(error: unknown): string {
  if (error instanceof DOMException) return error.name;
  if (error && typeof error === "object" && "name" in error) {
    return String((error as { name?: unknown }).name ?? "");
  }
  return "";
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function classifyFsaError(
  error: unknown,
  path: string,
  operation: string
): FsaNotebookError {
  const name = errorName(error);
  const message = errorMessage(error);
  let code: FsaNotebookErrorCode = "unknown";
  if (name === "NotFoundError") code = "not-found";
  else if (
    name === "NotAllowedError" ||
    name === "SecurityError" ||
    name === "NoModificationAllowedError"
  ) {
    code = "permission-denied";
  } else if (name === "TypeMismatchError") code = "not-directory";
  else if (name === "InvalidModificationError") code = "not-directory";
  else if (name === "TypeError" && /invalid|path/i.test(message)) {
    code = "invalid-path";
  }
  return new FsaNotebookError(code, path, operation, message || name);
}

function isNotFound(error: unknown): boolean {
  return error instanceof FsaNotebookError
    ? error.code === "not-found"
    : errorName(error) === "NotFoundError";
}

function splitParent(path: string): { parent: string; name: string } {
  const normalized = normalizeNotebookPath(path);
  if (normalized === "") {
    throw new FsaNotebookError(
      "invalid-path",
      path,
      "splitParent",
      "Cannot use the notebook root as a file path"
    );
  }
  const slash = normalized.lastIndexOf("/");
  return slash < 0
    ? { parent: "", name: normalized }
    : { parent: normalized.slice(0, slash), name: normalized.slice(slash + 1) };
}

/* --------------------------------------------------------------------------
 * Permission helpers + picker + handle persistence
 * ------------------------------------------------------------------------ */

export async function queryFsaPermission(
  handle: FsaDirectoryHandleLike,
  mode: FsaPermissionMode = "readwrite"
): Promise<FsaPermissionState> {
  if (typeof handle.queryPermission !== "function") return "granted";
  try {
    const state = await handle.queryPermission({ mode });
    return state === "granted" || state === "prompt" || state === "denied"
      ? state
      : "prompt";
  } catch {
    return "denied";
  }
}

export async function requestFsaPermission(
  handle: FsaDirectoryHandleLike,
  mode: FsaPermissionMode = "readwrite"
): Promise<FsaPermissionState> {
  if (typeof handle.requestPermission !== "function") return "granted";
  try {
    const state = await handle.requestPermission({ mode });
    return state === "granted" || state === "prompt" || state === "denied"
      ? state
      : "prompt";
  } catch {
    return "denied";
  }
}

export async function pickFsaNotebookFolder(
  options: {
    readonly picker?: FsaShowDirectoryPicker;
    readonly id?: string;
  } = {}
): Promise<FsaDirectoryHandleLike | null> {
  let picker = options.picker;
  if (!picker) {
    if (!isFileSystemAccessSupported() || typeof window === "undefined") {
      return null;
    }
    picker = (
      window as unknown as { showDirectoryPicker?: FsaShowDirectoryPicker }
    ).showDirectoryPicker;
  }
  if (typeof picker !== "function") return null;
  try {
    return await picker({
      id: options.id ?? "tapy-notebook",
      mode: "readwrite",
    });
  } catch (error) {
    if (errorName(error) === "AbortError") return null;
    throw classifyFsaError(error, "", "showDirectoryPicker");
  }
}

export function isFsaDirectoryHandleLike(
  value: unknown
): value is FsaDirectoryHandleLike {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<FsaDirectoryHandleLike>;
  return (
    candidate.kind === "directory" &&
    typeof candidate.name === "string" &&
    candidate.name.length > 0
  );
}

export async function persistFsaNotebookHandle(
  handle: FsaDirectoryHandleLike
): Promise<void> {
  await saveFsaDirectoryHandle(handle);
}

export async function loadPersistedFsaNotebookHandle(): Promise<FsaDirectoryHandleLike | null> {
  const stored = await loadFsaDirectoryHandle();
  return isFsaDirectoryHandleLike(stored) ? stored : null;
}

export async function forgetPersistedFsaNotebookHandle(): Promise<void> {
  await clearFsaDirectoryHandle();
}

/* --------------------------------------------------------------------------
 * Directory adapter
 * ------------------------------------------------------------------------ */

export interface FsaNotebookAdapterOptions {
  readonly rootHandle: FsaDirectoryHandleLike;
  readonly now?: () => number;
}

export class FsaNotebookAdapter implements NotebookAdapter {
  readonly rootHandle: FsaDirectoryHandleLike;
  private readonly now: () => number;

  constructor(input: FsaNotebookAdapterOptions | FsaDirectoryHandleLike) {
    const options: FsaNotebookAdapterOptions =
      "rootHandle" in input ? input : { rootHandle: input };
    this.rootHandle = options.rootHandle;
    this.now = options.now ?? (() => Date.now());
  }

  private async resolveDirectory(
    path: string,
    create: boolean
  ): Promise<FsaDirectoryHandleLike> {
    const normalized = normalizeNotebookPath(path);
    if (normalized === "") return this.rootHandle;
    let current = this.rootHandle;
    const segments = normalized.split("/");
    for (let index = 0; index < segments.length; index++) {
      const segment = segments[index];
      const currentPath = segments.slice(0, index + 1).join("/");
      try {
        current = await current.getDirectoryHandle(segment, { create });
      } catch (error) {
        throw classifyFsaError(error, currentPath, "getDirectoryHandle");
      }
    }
    return current;
  }

  private async parentOf(
    path: string,
    create: boolean
  ): Promise<{
    parent: FsaDirectoryHandleLike;
    name: string;
    parentPath: string;
  }> {
    const { parent: parentPath, name } = splitParent(path);
    const parent = await this.resolveDirectory(parentPath, create);
    return { parent, name, parentPath };
  }

  async readFile(path: string): Promise<string> {
    const normalized = normalizeNotebookPath(path);
    try {
      const { parent, name } = await this.parentOf(normalized, false);
      const fileHandle = await parent.getFileHandle(name);
      const file = await fileHandle.getFile();
      return await file.text();
    } catch (error) {
      if (error instanceof FsaNotebookError) throw error;
      throw classifyFsaError(error, normalized, "readFile");
    }
  }

  /**
   * Chrome's createWritable() writes to a swap file and replaces the target on
   * close, so this is the adapter's safe replacement path. There is no rename
   * primitive in the File System Access API.
   */
  async writeFileAtomic(path: string, content: string): Promise<void> {
    const normalized = normalizeNotebookPath(path);
    let writable: FsaWritableLike | null = null;
    try {
      const { parent, name } = await this.parentOf(normalized, true);
      const fileHandle = await parent.getFileHandle(name, { create: true });
      writable = await fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
    } catch (error) {
      if (writable && typeof writable.abort === "function") {
        try {
          await writable.abort();
        } catch {
          // best effort
        }
      }
      if (error instanceof FsaNotebookError) throw error;
      throw classifyFsaError(error, normalized, "writeFileAtomic");
    }
  }

  async createFileExclusive(path: string, content: string): Promise<boolean> {
    const normalized = normalizeNotebookPath(path);
    try {
      const { parent, name } = await this.parentOf(normalized, true);
      try {
        await parent.getFileHandle(name);
        return false;
      } catch (error) {
        if (!isNotFound(error)) throw error;
      }
      const fileHandle = await parent.getFileHandle(name, { create: true });
      const writable = await fileHandle.createWritable();
      try {
        await writable.write(content);
        await writable.close();
      } catch (error) {
        try {
          await writable.abort?.();
          await parent.removeEntry(name);
        } catch {
          // best effort cleanup
        }
        throw error;
      }
      return true;
    } catch (error) {
      if (error instanceof FsaNotebookError) throw error;
      throw classifyFsaError(error, normalized, "createFileExclusive");
    }
  }

  async deleteFile(path: string): Promise<void> {
    const normalized = normalizeNotebookPath(path);
    try {
      const { parent, name } = await this.parentOf(normalized, false);
      await parent.removeEntry(name);
    } catch (error) {
      if (isNotFound(error)) return;
      if (error instanceof FsaNotebookError) throw error;
      throw classifyFsaError(error, normalized, "deleteFile");
    }
  }

  async listDir(path: string): Promise<ReadonlyArray<NotebookDirEntry>> {
    const normalized = normalizeNotebookPath(path);
    try {
      const directory = await this.resolveDirectory(normalized, false);
      if (typeof directory.values === "function") {
        const entries: NotebookDirEntry[] = [];
        for await (const entry of directory.values()) {
          const name = entry.name;
          entries.push({
            name,
            path: normalized === "" ? name : `${normalized}/${name}`,
            kind: entry.kind === "directory" ? "directory" : "file",
          });
        }
        return entries.sort((left, right) =>
          left.name < right.name ? -1 : left.name > right.name ? 1 : 0
        );
      }
      if (typeof directory.entries === "function") {
        const entries: NotebookDirEntry[] = [];
        for await (const [name, entry] of directory.entries()) {
          entries.push({
            name,
            path: normalized === "" ? name : `${normalized}/${name}`,
            kind: entry.kind === "directory" ? "directory" : "file",
          });
        }
        return entries.sort((left, right) =>
          left.name < right.name ? -1 : left.name > right.name ? 1 : 0
        );
      }
      return [];
    } catch (error) {
      if (isNotFound(error)) return [];
      if (error instanceof FsaNotebookError) throw error;
      throw classifyFsaError(error, normalized, "listDir");
    }
  }

  async exists(path: string): Promise<boolean> {
    const normalized = normalizeNotebookPath(path);
    return (await this.stat(normalized)) !== null;
  }

  async stat(path: string): Promise<NotebookFileStat | null> {
    const normalized = normalizeNotebookPath(path);
    if (normalized === "") {
      return { kind: "directory", size: 0, mtimeMs: 0 };
    }
    try {
      const { parent, name } = await this.parentOf(normalized, false);
      try {
        const fileHandle = await parent.getFileHandle(name);
        const file = await fileHandle.getFile();
        return {
          kind: "file",
          size: file.size,
          mtimeMs: file.lastModified,
        };
      } catch (error) {
        // Real FSA handles throw TypeMismatchError when the name is a directory.
        if (!isNotFound(error) && errorName(error) !== "TypeMismatchError") {
          throw error;
        }
      }
      try {
        await parent.getDirectoryHandle(name);
        return { kind: "directory", size: 0, mtimeMs: 0 };
      } catch (error) {
        if (isNotFound(error)) return null;
        throw error;
      }
    } catch (error) {
      if (isNotFound(error)) return null;
      if (error instanceof FsaNotebookError) throw error;
      throw classifyFsaError(error, normalized, "stat");
    }
  }
}

export function createFsaNotebookAdapter(
  options: FsaNotebookAdapterOptions | FsaDirectoryHandleLike
): FsaNotebookAdapter {
  return new FsaNotebookAdapter(options);
}
