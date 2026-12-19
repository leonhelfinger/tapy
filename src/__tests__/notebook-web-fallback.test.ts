import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import {
  IndexedDbNotebookAdapter,
  createIndexedDbNotebookAdapter,
  hasIndexedDbNotebook,
  replaceIndexedDbNotebook,
} from "@/lib/notebook/web-fallback-notebook";
import {
  NotebookRepository,
  type NotebookAdapter,
} from "@/lib/notebook/notebook-adapter";

function installFreshIndexedDb(): void {
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: new IDBFactory(),
  });
}

describe("Notebook Phase 4/5 — IndexedDB fallback adapter", () => {
  beforeEach(() => {
    installFreshIndexedDb();
  });

  it("implements the NotebookAdapter contract over IndexedDB", async () => {
    const adapter: NotebookAdapter = createIndexedDbNotebookAdapter({
      now: () => 1234,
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
      mtimeMs: 1234,
    });
    expect(await adapter.stat(".tapy")).toMatchObject({ kind: "directory" });
    expect(await adapter.stat("")).toMatchObject({ kind: "directory" });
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
    await expect(adapter.readFile("missing.tapy")).rejects.toMatchObject({
      code: "not-found",
    });
  });

  it("supports exclusive create, overwrite and delete atomically", async () => {
    const adapter = new IndexedDbNotebookAdapter({ now: () => 50 });
    expect(
      await adapter.createFileExclusive(".tapy/conflicts/a.tapy", "one")
    ).toBe(true);
    expect(
      await adapter.createFileExclusive(".tapy/conflicts/a.tapy", "two")
    ).toBe(false);
    expect(await adapter.readFile(".tapy/conflicts/a.tapy")).toBe("one");
    await adapter.writeFileAtomic(".tapy/conflicts/a.tapy", "replaced");
    expect(await adapter.readFile(".tapy/conflicts/a.tapy")).toBe("replaced");
    await adapter.deleteFile(".tapy/conflicts/a.tapy");
    await adapter.deleteFile(".tapy/conflicts/a.tapy");
    expect(await adapter.exists(".tapy/conflicts/a.tapy")).toBe(false);
  });

  it("replaces the whole browser notebook in one operation and reports manifest availability", async () => {
    expect(await hasIndexedDbNotebook()).toBe(false);
    await replaceIndexedDbNotebook({
      ".tapy/notebook.json": "manifest",
      "Alpha.tapy": "alpha",
      "Beta.tapy": "beta",
    });
    expect(await hasIndexedDbNotebook()).toBe(true);
    const adapter = new IndexedDbNotebookAdapter();
    expect(await adapter.listDir("")).toEqual([
      { name: ".tapy", path: ".tapy", kind: "directory" },
      { name: "Alpha.tapy", path: "Alpha.tapy", kind: "file" },
      { name: "Beta.tapy", path: "Beta.tapy", kind: "file" },
    ]);
    await replaceIndexedDbNotebook({
      ".tapy/notebook.json": "manifest2",
      "Gamma.tapy": "gamma",
    });
    expect(await adapter.exists("Alpha.tapy")).toBe(false);
    expect(await adapter.readFile("Gamma.tapy")).toBe("gamma");
    expect(await adapter.readFile(".tapy/notebook.json")).toBe("manifest2");
  });

  it("works with NotebookRepository on a real IndexedDB fallback tree", async () => {
    const adapter = new IndexedDbNotebookAdapter();
    await adapter.writeFileAtomic(
      ".tapy/notebook.json",
      JSON.stringify({
        kind: "tapy-notebook",
        version: 1,
        name: "Browser Notebook",
        id: "notebook-browser",
        folders: [{ id: "folder-general", name: "Allgemein", createdAt: 0 }],
        createdAt: 1,
        updatedAt: 1,
      })
    );
    await adapter.writeFileAtomic(
      ".tapy/tombstones.json",
      JSON.stringify({ kind: "tapy-tombstones", version: 1, tombstones: {} })
    );
    const loaded = await new NotebookRepository(adapter).loadNotebook();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.notebook.manifest.name).toBe("Browser Notebook");
      expect(loaded.notebook.notes).toEqual([]);
    }
  });
});
