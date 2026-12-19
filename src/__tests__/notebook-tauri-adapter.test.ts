import { describe, expect, it, vi } from "vitest";
import { MemoryNotebookAdapter } from "@/lib/notebook/notebook-adapter";
import { NotebookRepository } from "@/lib/notebook/notebook-adapter";
import {
  NotebookFolderMonitor,
  TauriNotebookAdapter,
  TauriNotebookFsError,
  isIcloudUnavailableMessage,
  isTauriNotebookRuntime,
  pickNotebookFolder,
  type TauriDialogLike,
  type TauriFsLike,
} from "@/lib/notebook/tauri-notebook-adapter";

const ROOT = "/Users/tester/Library/Mobile Documents/com~apple~CloudDocs/Tapy";

class MockTauriFs implements TauriFsLike {
  readonly memory = new MemoryNotebookAdapter({ now: () => 500 });
  readonly writes: Array<{ path: string; options?: { createNew?: boolean } }> =
    [];
  readonly renames: Array<{ from: string; to: string }> = [];
  readonly removes: string[] = [];
  readonly mkdirs: string[] = [];
  failNextRename = false;
  readErrorBySuffix: Array<{ suffix: string; error: Error }> = [];
  listDirError: Error | null = null;
  existsError: Error | null = null;
  statError: Error | null = null;

  private rel(path: string): string {
    if (path === ROOT) return "";
    if (!path.startsWith(`${ROOT}/`)) {
      throw new Error(`Unexpected absolute path in mock: ${path}`);
    }
    return path.slice(ROOT.length + 1);
  }

  private takeReadError(path: string): Error | null {
    const index = this.readErrorBySuffix.findIndex((item) =>
      path.endsWith(item.suffix)
    );
    if (index < 0) return null;
    const [item] = this.readErrorBySuffix.splice(index, 1);
    return item.error;
  }

  async readTextFile(path: string): Promise<string> {
    const injected = this.takeReadError(path);
    if (injected) throw injected;
    try {
      return await this.memory.readFile(this.rel(path));
    } catch {
      throw new Error(`No such file or directory (os error 2): ${path}`);
    }
  }

  async writeTextFile(
    path: string,
    data: string,
    options?: { createNew?: boolean }
  ): Promise<void> {
    this.writes.push({ path, options });
    if (options?.createNew) {
      const created = await this.memory.createFileExclusive(
        this.rel(path),
        data
      );
      if (!created) throw new Error(`File exists (os error 17): ${path}`);
      return;
    }
    await this.memory.writeFileAtomic(this.rel(path), data);
  }

  async readDir(path: string) {
    if (this.listDirError) {
      const error = this.listDirError;
      this.listDirError = null;
      throw error;
    }
    try {
      const entries = await this.memory.listDir(this.rel(path));
      return entries.map((entry) => ({
        name: entry.name,
        isFile: entry.kind === "file",
        isDirectory: entry.kind === "directory",
      }));
    } catch {
      throw new Error("No such file or directory (os error 2)");
    }
  }

  async mkdir(path: string): Promise<void> {
    this.mkdirs.push(path);
  }

  async remove(path: string): Promise<void> {
    this.removes.push(path);
    await this.memory.deleteFile(this.rel(path));
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    if (this.failNextRename) {
      this.failNextRename = false;
      throw new Error("rename is not supported on this provider");
    }
    this.renames.push({ from: oldPath, to: newPath });
    const content = await this.readTextFile(oldPath);
    await this.memory.writeFileAtomic(this.rel(newPath), content);
    await this.memory.deleteFile(this.rel(oldPath));
  }

  async stat(path: string) {
    if (this.statError) {
      const error = this.statError;
      this.statError = null;
      throw error;
    }
    const info = await this.memory.stat(this.rel(path));
    if (!info) throw new Error("No such file or directory (os error 2)");
    return {
      isFile: info.kind === "file",
      isDirectory: info.kind === "directory",
      size: info.size,
      mtime: new Date(info.mtimeMs),
    };
  }

  async exists(path: string): Promise<boolean> {
    if (this.existsError) {
      const error = this.existsError;
      this.existsError = null;
      throw error;
    }
    return this.memory.exists(this.rel(path));
  }
}

describe("Notebook Phase 2 — Tauri folder adapter", () => {
  it("maps relative paths to the selected absolute folder and does atomic temp+rename writes", async () => {
    const fs = new MockTauriFs();
    const adapter = new TauriNotebookAdapter({
      rootPath: ROOT,
      fs,
      now: () => 1000,
      randomSuffix: () => "abcdefgh",
    });
    await adapter.writeFileAtomic(".tapy/notebook.json", "{}");
    expect(fs.mkdirs).toContain(`${ROOT}/.tapy`);
    expect(fs.writes[0].path).toBe(
      `${ROOT}/.tapy/notebook.json.tmp-1000-abcdefgh`
    );
    expect(fs.writes[0].options).toEqual({ createNew: true });
    expect(fs.renames).toContainEqual({
      from: `${ROOT}/.tapy/notebook.json.tmp-1000-abcdefgh`,
      to: `${ROOT}/.tapy/notebook.json`,
    });
    expect(await adapter.readFile(".tapy/notebook.json")).toBe("{}");
    expect(await adapter.exists(".tapy/notebook.json")).toBe(true);
    expect((await adapter.stat(".tapy/notebook.json"))?.kind).toBe("file");
    expect(await adapter.listDir(".tapy")).toEqual([
      { name: "notebook.json", path: ".tapy/notebook.json", kind: "file" },
    ]);
    await adapter.deleteFile(".tapy/notebook.json");
    expect(await adapter.exists(".tapy/notebook.json")).toBe(false);
  });

  it("falls back to a direct write when atomic rename is unavailable and cleans the temp file", async () => {
    const fs = new MockTauriFs();
    const adapter = new TauriNotebookAdapter({
      rootPath: ROOT,
      fs,
      now: () => 1000,
      randomSuffix: () => "temp1234",
    });
    fs.failNextRename = true;
    await adapter.writeFileAtomic("Notes.tapy", "BODY");
    expect(await adapter.readFile("Notes.tapy")).toBe("BODY");
    const tempPath = `${ROOT}/Notes.tapy.tmp-1000-temp1234`;
    expect(fs.removes).toContain(tempPath);
    expect(fs.removes).toContainEqual(tempPath);
    // direct fallback write happened without createNew and final content exists.
    expect(fs.writes.some((write) => write.path === `${ROOT}/Notes.tapy`)).toBe(
      true
    );
    expect(fs.renames).toEqual([]);
  });

  it("uses plugin createNew for exclusive conflict/new-note creation", async () => {
    const fs = new MockTauriFs();
    const adapter = new TauriNotebookAdapter({ rootPath: ROOT, fs });
    expect(
      await adapter.createFileExclusive(".tapy/conflicts/a.tapy", "one")
    ).toBe(true);
    expect(
      await adapter.createFileExclusive(".tapy/conflicts/a.tapy", "two")
    ).toBe(false);
    expect(await adapter.readFile(".tapy/conflicts/a.tapy")).toBe("one");
    expect(fs.writes[0].options).toEqual({ createNew: true });
  });

  it("classifies iCloud/dataless errors as retryable and missing files as not-found", async () => {
    const fs = new MockTauriFs();
    const adapter = new TauriNotebookAdapter({ rootPath: ROOT, fs });
    await adapter.writeFileAtomic("Cloud.tapy", "pending");
    fs.readErrorBySuffix.push({
      suffix: "Cloud.tapy",
      error: new Error(
        "The file is dataless and must be downloaded from iCloud (NSCocoaErrorDomain code 257)"
      ),
    });
    await expect(adapter.readFile("Cloud.tapy")).rejects.toMatchObject({
      name: "TauriNotebookFsError",
      code: "icloud-unavailable",
      retryable: true,
    });
    await expect(adapter.readFile("Missing.tapy")).rejects.toMatchObject({
      code: "not-found",
      retryable: false,
    });

    // A temporary eviction must not become an empty directory listing.
    fs.listDirError = new Error(
      "Resource temporarily unavailable: iCloud file is not downloaded"
    );
    await expect(adapter.listDir("")).rejects.toMatchObject({
      code: "icloud-unavailable",
      retryable: true,
    });

    fs.statError = new Error("The file is dataless (iCloud Drive)");
    await expect(adapter.stat("Cloud.tapy")).rejects.toMatchObject({
      code: "icloud-unavailable",
      retryable: true,
    });

    expect(isIcloudUnavailableMessage("iCloud dataless file")).toBe(true);
    expect(isIcloudUnavailableMessage("No such file or directory")).toBe(false);
    const error = new TauriNotebookFsError(
      "not-found",
      "/x",
      "readFile",
      "No such file"
    );
    expect(error.retryable).toBe(false);
  });

  it("reports a missing directory from listDir as an empty list but propagates other failures", async () => {
    const fs = new MockTauriFs();
    const adapter = new TauriNotebookAdapter({ rootPath: ROOT, fs });
    expect(await adapter.listDir("does-not-exist")).toEqual([]);
    // A real missing file read still throws.
    await expect(adapter.readFile("does-not-exist")).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("returns no folder outside the Tauri runtime and uses the injected dialog otherwise", async () => {
    expect(isTauriNotebookRuntime()).toBe(false);
    expect(await pickNotebookFolder()).toBeNull();
    const dialog: TauriDialogLike = {
      open: vi.fn(async () => "/Users/tester/iCloud/Notes"),
    };
    expect(
      await pickNotebookFolder({ dialog, title: "Choose Notebook Folder" })
    ).toBe("/Users/tester/iCloud/Notes");
    expect(dialog.open).toHaveBeenCalledWith(
      expect.objectContaining({ directory: true, multiple: false })
    );
    dialog.open = vi.fn(async () => null);
    expect(await pickNotebookFolder({ dialog })).toBeNull();
    dialog.open = vi.fn(async () => ["/Users/tester/One"]);
    expect(await pickNotebookFolder({ dialog })).toBe("/Users/tester/One");
  });
});

function loadedNotebook(notes: Array<{ id: string; body: string }>) {
  return {
    manifest: {
      kind: "tapy-notebook" as const,
      version: 1 as const,
      name: "N",
      id: "notebook-1",
      folders: [],
      createdAt: 1,
      updatedAt: 1,
    },
    notes: notes.map((note) => ({
      id: note.id,
      title: note.id,
      folder: "folder-general",
      tags: [],
      createdAt: 1,
      updatedAt: 2,
      pinned: false,
      trashed: false,
      formatVersion: 1 as const,
      unknownFrontmatter: {},
      body: note.body,
    })),
    trashedNotes: [],
    tombstones: [],
    conflicts: [],
    issues: [],
  };
}

describe("Notebook Phase 2 — focus/poll monitor and iCloud", () => {
  it("detects external changes and keeps retryable iCloud failures from becoming deletions", async () => {
    const results = [
      {
        ok: true as const,
        notebook: loadedNotebook([{ id: "a", body: "one" }]),
      },
      {
        ok: true as const,
        notebook: loadedNotebook([{ id: "a", body: "one" }]),
      },
      {
        ok: false as const,
        error: {
          code: "unavailable" as const,
          message: "iCloud file is dataless",
        },
      },
      {
        ok: true as const,
        notebook: loadedNotebook([{ id: "a", body: "two" }]),
      },
    ];
    const repository = {
      loadNotebook: vi.fn(async () => results.shift()!),
    } as unknown as NotebookRepository;
    const onResult = vi.fn();
    const monitor = new NotebookFolderMonitor(repository, { onResult });

    expect(await monitor.poll()).toMatchObject({
      status: "ok",
      changed: false,
    });
    expect(await monitor.poll()).toMatchObject({
      status: "ok",
      changed: false,
    });
    expect(await monitor.poll()).toMatchObject({
      status: "unavailable",
      changed: false,
      retryable: true,
    });
    expect(await monitor.poll()).toMatchObject({
      status: "ok",
      changed: true,
    });
    expect(onResult).toHaveBeenCalledTimes(4);
  });

  it("reports non-retryable load errors as error and never throws from poll", async () => {
    const repository = {
      loadNotebook: vi.fn(async () => ({
        ok: false as const,
        error: {
          code: "manifest-unreadable" as const,
          message: "missing manifest",
        },
      })),
    } as unknown as NotebookRepository;
    const monitor = new NotebookFolderMonitor(repository);
    await expect(monitor.poll()).resolves.toMatchObject({
      status: "error",
      retryable: false,
      changed: false,
    });
  });

  it("turns an adapter iCloud error into a retryable repository load error instead of an empty notebook", async () => {
    const fs = new MockTauriFs();
    const adapter = new TauriNotebookAdapter({ rootPath: ROOT, fs });
    await adapter.writeFileAtomic(".tapy/notebook.json", "{}");
    fs.readErrorBySuffix.push({
      suffix: "notebook.json",
      error: new Error("iCloud dataless file (not downloaded)"),
    });
    const repo = new NotebookRepository(adapter);
    const loaded = await repo.loadNotebook();
    expect(loaded).toMatchObject({
      ok: false,
      error: { code: "unavailable" },
    });
    fs.readErrorBySuffix.push({
      suffix: "notebook.json",
      error: new Error("iCloud dataless file (not downloaded)"),
    });
    const monitor = new NotebookFolderMonitor(repo);
    await expect(monitor.poll()).resolves.toMatchObject({
      status: "unavailable",
      retryable: true,
      changed: false,
    });
  });
});
