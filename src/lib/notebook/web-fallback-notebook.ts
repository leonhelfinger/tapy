/**
 * Safari/Firefox/mobile-web Notebook fallback: full Notebook functionality in
 * IndexedDB using the same NotebookAdapter contract as Tauri and FSA.
 */
import {
  NotebookFsError,
  normalizeNotebookPath,
  type NotebookAdapter,
  type NotebookDirEntry,
  type NotebookFileStat,
} from "@/lib/notebook/notebook-adapter";
import {
  deleteBrowserFileRecord,
  getAllBrowserFileRecords,
  getBrowserFileRecord,
  hasBrowserNotebookFiles,
  isBrowserStorageAvailable,
  putBrowserFileExclusive,
  putBrowserFileRecord,
  replaceBrowserFileRecords,
  type BrowserFileRecord,
} from "@/lib/notebook/notebook-browser-store";

export interface IndexedDbNotebookAdapterOptions {
  readonly now?: () => number;
}

const ROOT = "";

function parentDirectoriesFromFiles(
  files: ReadonlyArray<BrowserFileRecord>
): Set<string> {
  const dirs = new Set<string>();
  for (const file of files) {
    const parts = file.path.split("/");
    for (let index = 1; index < parts.length; index++) {
      dirs.add(parts.slice(0, index).join("/"));
    }
  }
  return dirs;
}

export class IndexedDbNotebookAdapter implements NotebookAdapter {
  private readonly now: () => number;

  constructor(options: IndexedDbNotebookAdapterOptions = {}) {
    this.now = options.now ?? (() => Date.now());
  }

  private isFileLike(
    record: BrowserFileRecord | undefined
  ): record is BrowserFileRecord {
    return record !== undefined;
  }

  async readFile(path: string): Promise<string> {
    const normalized = normalizeNotebookPath(path);
    const record = await getBrowserFileRecord(normalized);
    if (!record) throw new NotebookFsError("not-found", normalized);
    return record.content;
  }

  async writeFileAtomic(path: string, content: string): Promise<void> {
    const normalized = normalizeNotebookPath(path);
    await putBrowserFileRecord({
      path: normalized,
      content,
      mtimeMs: this.now(),
    });
  }

  async createFileExclusive(path: string, content: string): Promise<boolean> {
    const normalized = normalizeNotebookPath(path);
    return putBrowserFileExclusive({
      path: normalized,
      content,
      mtimeMs: this.now(),
    });
  }

  async deleteFile(path: string): Promise<void> {
    await deleteBrowserFileRecord(normalizeNotebookPath(path));
  }

  async listDir(path: string): Promise<ReadonlyArray<NotebookDirEntry>> {
    const normalized = normalizeNotebookPath(path);
    const files = await getAllBrowserFileRecords();
    if (files.some((file) => file.path === normalized)) {
      throw new NotebookFsError("not-directory", normalized);
    }
    const directories = parentDirectoriesFromFiles(files);
    if (normalized !== ROOT && !directories.has(normalized)) return [];
    const prefix = normalized === ROOT ? "" : `${normalized}/`;
    const entries = new Map<string, NotebookDirEntry>();
    for (const file of files) {
      if (!file.path.startsWith(prefix)) continue;
      const remainder = file.path.slice(prefix.length);
      if (remainder.length === 0) continue;
      const slash = remainder.indexOf("/");
      if (slash < 0) {
        entries.set(remainder, {
          name: remainder,
          path: file.path,
          kind: "file",
        });
      } else {
        const name = remainder.slice(0, slash);
        entries.set(name, {
          name,
          path: normalized === ROOT ? name : `${normalized}/${name}`,
          kind: "directory",
        });
      }
    }
    return [...entries.values()].sort((left, right) =>
      left.name < right.name ? -1 : left.name > right.name ? 1 : 0
    );
  }

  async exists(path: string): Promise<boolean> {
    const normalized = normalizeNotebookPath(path);
    if (normalized === ROOT) return true;
    return (await this.stat(normalized)) !== null;
  }

  async stat(path: string): Promise<NotebookFileStat | null> {
    const normalized = normalizeNotebookPath(path);
    const files = await getAllBrowserFileRecords();
    const file = files.find((candidate) => candidate.path === normalized);
    if (file) {
      return {
        kind: "file",
        size: new TextEncoder().encode(file.content).length,
        mtimeMs: file.mtimeMs,
      };
    }
    if (normalized === ROOT) {
      return { kind: "directory", size: 0, mtimeMs: 0 };
    }
    if (parentDirectoriesFromFiles(files).has(normalized)) {
      return { kind: "directory", size: 0, mtimeMs: 0 };
    }
    return null;
  }
}

export function createIndexedDbNotebookAdapter(
  options?: IndexedDbNotebookAdapterOptions
): IndexedDbNotebookAdapter {
  return new IndexedDbNotebookAdapter(options);
}

/** Honest availability check: is there a browser-stored notebook manifest? */
export async function hasIndexedDbNotebook(): Promise<boolean> {
  if (!isBrowserStorageAvailable()) return false;
  return hasBrowserNotebookFiles();
}

/**
 * Validated-import helper: replaces all browser-stored files and writes them
 * in one IndexedDB transaction. Callers validate the archive before this.
 */
export async function replaceIndexedDbNotebook(
  files: Readonly<Record<string, string>>
): Promise<void> {
  await replaceBrowserFileRecords(files);
}

export function isIndexedDbNotebookSupported(): boolean {
  return isBrowserStorageAvailable();
}
