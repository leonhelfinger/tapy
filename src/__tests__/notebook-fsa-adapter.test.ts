import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import {
  FsaNotebookError,
  classifyFsaError,
  createFsaNotebookAdapter,
  forgetPersistedFsaNotebookHandle,
  loadPersistedFsaNotebookHandle,
  persistFsaNotebookHandle,
  pickFsaNotebookFolder,
  queryFsaPermission,
  requestFsaPermission,
  type FsaDirectoryHandleLike,
  type FsaFileHandleLike,
  type FsaFileLike,
  type FsaPermissionState,
  type FsaWritableLike,
} from "@/lib/notebook/fsa-notebook-adapter";
import {
  NotebookRepository,
  type NotebookAdapter,
} from "@/lib/notebook/notebook-adapter";
import { migrateWorkspaceToNotebook } from "@/lib/notebook/notebook-migration";
import { parseTapyFile, serializeTapyFile } from "@/lib/notebook/tapy-format";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";

interface PermissionBox {
  state: FsaPermissionState;
  requestResult: FsaPermissionState;
}

function permissionError(): DOMException {
  return new DOMException("The request is not allowed", "NotAllowedError");
}

class MockFileHandle implements FsaFileHandleLike {
  readonly kind = "file" as const;
  readonly name: string;
  readonly parent: MockDirectoryHandle;
  content: string;
  mtime: number;

  constructor(parent: MockDirectoryHandle, name: string, content = "") {
    this.parent = parent;
    this.name = name;
    this.content = content;
    this.mtime = 100;
  }

  private root(): MockDirectoryHandle {
    return this.parent.rootDirectory();
  }

  async getFile(): Promise<FsaFileLike> {
    this.root().assertAllowed();
    return {
      name: this.name,
      size: new TextEncoder().encode(this.content).length,
      lastModified: this.mtime,
      text: async () => this.content,
    };
  }

  async createWritable(): Promise<FsaWritableLike> {
    this.root().assertAllowed();
    const chunks: string[] = [];
    let closed = false;
    let aborted = false;
    return {
      write: async (data: string) => {
        if (closed || aborted) throw new Error("writable closed");
        chunks.push(data);
      },
      close: async () => {
        if (aborted) throw new Error("writable aborted");
        this.content = chunks.join("");
        this.mtime = this.root().nextMtime();
        closed = true;
      },
      abort: async () => {
        aborted = true;
      },
    };
  }
}

class MockDirectoryHandle implements FsaDirectoryHandleLike {
  readonly kind = "directory" as const;
  readonly name: string;
  private readonly parent: MockDirectoryHandle | null;
  private readonly permissions: PermissionBox;
  private readonly mtimeRef: { value: number };
  readonly dirs = new Map<string, MockDirectoryHandle>();
  readonly files = new Map<string, MockFileHandle>();
  private iterationOrder = ["dirs", "files"] as const;

  constructor(
    name: string,
    parent: MockDirectoryHandle | null = null,
    permissions: PermissionBox = { state: "granted", requestResult: "granted" },
    mtimeRef: { value: number } = { value: 100 }
  ) {
    this.name = name;
    this.parent = parent;
    this.permissions = permissions;
    this.mtimeRef = mtimeRef;
  }

  rootDirectory(): MockDirectoryHandle {
    return this.parent ? this.parent.rootDirectory() : this;
  }

  get permissionState(): FsaPermissionState {
    return this.permissions.state;
  }

  set permissionState(value: FsaPermissionState) {
    this.permissions.state = value;
  }

  set requestResult(value: FsaPermissionState) {
    this.permissions.requestResult = value;
  }

  nextMtime(): number {
    this.mtimeRef.value += 1;
    return this.mtimeRef.value;
  }

  assertAllowed(): void {
    if (this.permissions.state !== "granted") throw permissionError();
  }

  async queryPermission(): Promise<FsaPermissionState> {
    return this.permissions.state;
  }

  async requestPermission(): Promise<FsaPermissionState> {
    this.permissions.state = this.permissions.requestResult;
    return this.permissions.state;
  }

  private childOfCurrent(path: string[]): MockDirectoryHandle {
    let current = this.rootDirectory();
    for (const segment of path) {
      const next = current.dirs.get(segment);
      if (!next) throw new DOMException("No directory", "NotFoundError");
      current = next;
    }
    return current;
  }

  async getDirectoryHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<MockDirectoryHandle> {
    this.assertAllowed();
    if (this.files.has(name)) {
      throw new DOMException("Is a file", "TypeMismatchError");
    }
    const existing = this.dirs.get(name);
    if (existing) return existing;
    if (!options?.create)
      throw new DOMException("Missing directory", "NotFoundError");
    const created = new MockDirectoryHandle(
      name,
      this,
      this.permissions,
      this.mtimeRef
    );
    this.dirs.set(name, created);
    return created;
  }

  async getFileHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<MockFileHandle> {
    this.assertAllowed();
    if (this.dirs.has(name)) {
      throw new DOMException("Is a directory", "TypeMismatchError");
    }
    const existing = this.files.get(name);
    if (existing) return existing;
    if (!options?.create)
      throw new DOMException("Missing file", "NotFoundError");
    const created = new MockFileHandle(this, name);
    this.files.set(name, created);
    return created;
  }

  async removeEntry(name: string): Promise<void> {
    this.assertAllowed();
    if (this.files.delete(name)) return;
    if (this.dirs.delete(name)) return;
    throw new DOMException("Missing entry", "NotFoundError");
  }

  async *values(): AsyncGenerator<FsaFileHandleLike | FsaDirectoryHandleLike> {
    this.assertAllowed();
    for (const order of this.iterationOrder) {
      const map = order === "dirs" ? this.dirs : this.files;
      for (const entry of map.values()) yield entry;
    }
  }

  async writeExternal(path: string, content: string): Promise<void> {
    const segments = path.split("/");
    const name = segments.pop();
    if (!name) throw new Error("bad path");
    const directory = this.childOfCurrent(segments);
    directory.assertAllowed();
    const existing = directory.files.get(name);
    if (existing) {
      existing.content = content;
      existing.mtime = this.nextMtime();
      return;
    }
    const file = new MockFileHandle(directory, name, content);
    file.mtime = this.nextMtime();
    directory.files.set(name, file);
  }
}

function makeRoot(
  permission: FsaPermissionState = "granted"
): MockDirectoryHandle {
  return new MockDirectoryHandle("Notebook", null, {
    state: permission,
    requestResult: "granted",
  });
}

function workspaceForMigration(): StoredWorkspaceState {
  return {
    sheets: [
      {
        id: "alpha",
        title: "Alpha",
        content: "1 + 1\n",
        updatedAt: 10,
        folderId: "folder-general",
        history: [
          {
            id: "h1",
            timestamp: 5,
            title: "Alpha",
            content: "1",
            characterCount: 1,
            wordCount: 1,
          },
        ],
      },
    ],
    folders: [{ id: "folder-general", name: "Allgemein", createdAt: 0 }],
    tags: [],
    activeSheetId: "alpha",
    openTabSheetIds: ["alpha"],
    viewMode: "list",
    revision: 1,
  };
}

describe("Notebook Phase 4/5 — File System Access adapter", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
  });

  it("implements NotebookAdapter over mocked directory handles", async () => {
    const root = makeRoot();
    const adapter: NotebookAdapter = createFsaNotebookAdapter({
      rootHandle: root,
      now: () => 999,
    });
    await adapter.writeFileAtomic(".tapy/notebook.json", "{}");
    await adapter.writeFileAtomic("Alpha.tapy", "hello");
    await adapter.writeFileAtomic(".tapy/history/alpha.jsonl", "{}\n");
    expect(await adapter.readFile("Alpha.tapy")).toBe("hello");
    expect(await adapter.exists("Alpha.tapy")).toBe(true);
    expect(await adapter.exists("missing.tapy")).toBe(false);
    expect(await adapter.stat("Alpha.tapy")).toMatchObject({
      kind: "file",
      size: 5,
    });
    expect(await adapter.stat(".tapy")).toMatchObject({ kind: "directory" });
    expect(await adapter.listDir("")).toEqual([
      { name: ".tapy", path: ".tapy", kind: "directory" },
      { name: "Alpha.tapy", path: "Alpha.tapy", kind: "file" },
    ]);
    expect(await adapter.listDir(".tapy/history")).toEqual([
      {
        name: "alpha.jsonl",
        path: ".tapy/history/alpha.jsonl",
        kind: "file",
      },
    ]);
    expect(await adapter.listDir("nope")).toEqual([]);
    expect(
      await adapter.createFileExclusive!(".tapy/conflicts/a.tapy", "one")
    ).toBe(true);
    expect(
      await adapter.createFileExclusive!(".tapy/conflicts/a.tapy", "two")
    ).toBe(false);
    expect(await adapter.readFile(".tapy/conflicts/a.tapy")).toBe("one");
    await adapter.writeFileAtomic(".tapy/conflicts/a.tapy", "replaced");
    expect(await adapter.readFile(".tapy/conflicts/a.tapy")).toBe("replaced");
    await adapter.deleteFile(".tapy/conflicts/a.tapy");
    await adapter.deleteFile(".tapy/conflicts/a.tapy");
    expect(await adapter.exists(".tapy/conflicts/a.tapy")).toBe(false);
    await expect(adapter.readFile("missing.tapy")).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("classifies prompt/denied permission states and requests permission explicitly", async () => {
    const root = makeRoot("prompt");
    expect(await queryFsaPermission(root)).toBe("prompt");
    const adapter = createFsaNotebookAdapter({ rootHandle: root });
    await expect(adapter.readFile(".tapy/notebook.json")).rejects.toMatchObject(
      {
        name: "FsaNotebookError",
        code: "permission-denied",
        retryable: true,
      }
    );

    root.requestResult = "granted";
    expect(await requestFsaPermission(root)).toBe("granted");
    expect(await queryFsaPermission(root)).toBe("granted");
    await adapter.writeFileAtomic("Alpha.tapy", "ok");
    expect(await adapter.readFile("Alpha.tapy")).toBe("ok");

    root.permissionState = "denied";
    root.requestResult = "denied";
    expect(await queryFsaPermission(root)).toBe("denied");
    expect(await requestFsaPermission(root)).toBe("denied");
    await expect(adapter.listDir("")).rejects.toMatchObject({
      code: "permission-denied",
      retryable: true,
    });

    const unknown = classifyFsaError(
      new DOMException("gone", "NotFoundError"),
      "x",
      "readFile"
    );
    expect(unknown).toMatchObject({ code: "not-found", retryable: false });
    expect(unknown).toBeInstanceOf(FsaNotebookError);
  });

  it("returns null on a cancelled picker and classifies picker errors", async () => {
    const root = makeRoot();
    expect(await pickFsaNotebookFolder({ picker: async () => root })).toBe(
      root
    );
    expect(
      await pickFsaNotebookFolder({
        picker: async () => {
          throw new DOMException("Aborted", "AbortError");
        },
      })
    ).toBeNull();
    await expect(
      pickFsaNotebookFolder({
        picker: async () => {
          throw new DOMException("Blocked", "NotAllowedError");
        },
      })
    ).rejects.toMatchObject({ code: "permission-denied", retryable: true });
  });

  it("persists the directory handle in IndexedDB across calls", async () => {
    const handle = makeRoot("granted");
    await persistFsaNotebookHandle(handle);
    const loaded = await loadPersistedFsaNotebookHandle();
    expect(loaded).not.toBeNull();
    expect(loaded?.name).toBe("Notebook");
    expect(loaded?.kind).toBe("directory");
    await forgetPersistedFsaNotebookHandle();
    expect(await loadPersistedFsaNotebookHandle()).toBeNull();
  });

  it("creates a conflict copy when a live save loses to an external FSA edit", async () => {
    const root = makeRoot();
    const adapter = createFsaNotebookAdapter({ rootHandle: root });
    const migration = migrateWorkspaceToNotebook(
      { workspace: workspaceForMigration() },
      { notebookId: "nb-test", notebookName: "Notebook", now: 1000 }
    );
    for (const [path, content] of Object.entries(migration.files)) {
      await adapter.writeFileAtomic(path, content);
    }
    const notePath = Object.keys(migration.files).find((path) => {
      if (!path.endsWith(".tapy") || path.startsWith(".tapy/")) return false;
      return path;
    });
    expect(notePath).toBeDefined();
    if (!notePath) return;

    const repo = new NotebookRepository(adapter, {
      deviceId: "device-test",
      now: () => 2000,
    });
    const loaded = await repo.loadNotebook();
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const baseNote = loaded.notebook.notes[0];
    const external = serializeTapyFile({
      ...baseNote,
      body: "external edit",
      updatedAt: 2100,
    });
    expect(external.ok).toBe(true);
    if (!external.ok) return;
    await root.writeExternal(notePath, external.text);
    const mine = { ...baseNote, body: "my edit", updatedAt: 2200 };
    const saved = await repo.saveSheet(mine);
    expect(saved.status).toBe("conflict");
    if (saved.status !== "conflict") return;
    const conflict = parseTapyFile(await adapter.readFile(saved.conflictPath));
    expect(conflict.ok && conflict.note.body).toBe("my edit");
    const main = parseTapyFile(await adapter.readFile(notePath));
    expect(main.ok && main.note.body).toBe("external edit");
  });
});
