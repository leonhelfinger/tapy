import { beforeEach, describe, expect, it } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { strToU8, zipSync } from "fflate";
import {
  NotebookZipError,
  buildNotebookZipFileName,
  collectNotebookTreeFiles,
  exportNotebookZip,
  isAllowedNotebookZipPath,
  parseNotebookZip,
} from "@/lib/notebook/notebook-zip";
import {
  MemoryNotebookAdapter,
  NotebookRepository,
} from "@/lib/notebook/notebook-adapter";
import { migrateWorkspaceToNotebook } from "@/lib/notebook/notebook-migration";
import { replaceIndexedDbNotebook } from "@/lib/notebook/web-fallback-notebook";
import { createIndexedDbNotebookAdapter } from "@/lib/notebook/web-fallback-notebook";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";

function workspace(): StoredWorkspaceState {
  return {
    sheets: [
      {
        id: "alpha",
        title: "Alpha",
        content: "1 + 1\n",
        updatedAt: 200,
        folderId: "folder-general",
        tagIds: ["tag-1"],
        history: [
          {
            id: "h2",
            timestamp: 150,
            title: "Alpha",
            content: "1 + 1",
            characterCount: 5,
            wordCount: 3,
          },
          {
            id: "h1",
            timestamp: 100,
            title: "Alpha",
            content: "1",
            characterCount: 1,
            wordCount: 1,
          },
        ],
      },
      {
        id: "trashed",
        title: "Trashed",
        content: "old",
        updatedAt: 120,
        deletedAt: 130,
      },
    ],
    folders: [{ id: "folder-general", name: "Allgemein", createdAt: 0 }],
    tags: [{ id: "tag-1", name: "Tax", color: "blue" }],
    activeSheetId: "alpha",
    openTabSheetIds: ["alpha"],
    viewMode: "list",
    revision: 2,
  };
}

function migrationFiles(): Record<string, string> {
  return migrateWorkspaceToNotebook(
    { workspace: workspace(), tombstones: [{ id: "gone", deletedAt: 90 }] },
    { notebookId: "notebook-zip-test", notebookName: "ZIP Test", now: 1000 }
  ).files;
}

function zippable(files: Record<string, string>): Record<string, Uint8Array> {
  return Object.fromEntries(
    Object.entries(files).map(([path, content]) => [path, strToU8(content)])
  );
}

describe("Notebook Phase 4/5 — ZIP export/import", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new IDBFactory(),
    });
  });

  it("exports the exact .tapy layout and imports it back losslessly", async () => {
    const files = migrationFiles();
    const adapter = new MemoryNotebookAdapter({ initialFiles: files });
    const exported = await exportNotebookZip(adapter);
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    expect(exported.bytes).toBeInstanceOf(Uint8Array);
    expect(exported.fileCount).toBe(Object.keys(files).length);

    const parsed = await parseNotebookZip(exported.bytes);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Object.keys(parsed.files).sort()).toEqual(Object.keys(files).sort());
    for (const path of Object.keys(files)) {
      expect(parsed.files[path]).toBe(files[path]);
    }
    expect(parsed.summary).toMatchObject({
      noteCount: 1,
      trashedCount: 1,
      tombstoneCount: 1,
      historyFileCount: 1,
    });
    expect(parsed.notebook.manifest.name).toBe("ZIP Test");

    // Browser side: import into IndexedDB, then read the same tree back.
    await replaceIndexedDbNotebook(parsed.files);
    const browserAdapter = createIndexedDbNotebookAdapter();
    expect(await collectNotebookTreeFiles(browserAdapter)).toEqual(files);
    const loaded = await new NotebookRepository(browserAdapter).loadNotebook();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.notebook.notes.map((note) => note.id)).toEqual(["alpha"]);
      expect(loaded.notebook.trashedNotes.map((note) => note.id)).toEqual([
        "trashed",
      ]);
      expect(loaded.notebook.manifest.tags).toEqual(workspace().tags);
    }
  });

  it("rejects random, truncated and empty archives without touching existing browser data", async () => {
    const valid = migrationFiles();
    const exported = await exportNotebookZip(
      new MemoryNotebookAdapter({ initialFiles: valid })
    );
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    await replaceIndexedDbNotebook(valid);
    const before = await collectNotebookTreeFiles(
      createIndexedDbNotebookAdapter()
    );

    for (const bad of [
      new Uint8Array([1, 2, 3, 4]),
      exported.bytes.slice(0, exported.bytes.length - 12),
      new Uint8Array(0),
    ]) {
      const result = await parseNotebookZip(bad);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.length).toBeGreaterThan(3);
    }
    const after = await collectNotebookTreeFiles(
      createIndexedDbNotebookAdapter()
    );
    expect(after).toEqual(before);
  });

  it("rejects unexpected files, missing manifest, bad notes and corrupt history", async () => {
    const valid = migrationFiles();
    const validZip = zipSync(zippable(valid));

    const withReadme = await parseNotebookZip(
      zipSync(zippable({ ...valid, "readme.txt": "hello" }))
    );
    expect(withReadme).toMatchObject({ ok: false });
    if (!withReadme.ok)
      expect(withReadme.error).toContain("unexpected archive entry");

    const noManifest = { ...valid };
    delete noManifest[".tapy/notebook.json"];
    const missing = await parseNotebookZip(zipSync(zippable(noManifest)));
    expect(missing).toMatchObject({ ok: false });
    if (!missing.ok) expect(missing.error).toContain("notebook.json");

    const badNote = { ...valid };
    const notePath = Object.keys(valid).find(
      (path) => path.endsWith(".tapy") && !path.startsWith(".tapy/")
    );
    expect(notePath).toBeTruthy();
    if (notePath) badNote[notePath] = "not a tapy note";
    const badNoteResult = await parseNotebookZip(zipSync(zippable(badNote)));
    expect(badNoteResult).toMatchObject({ ok: false });
    if (!badNoteResult.ok)
      expect(badNoteResult.error).toMatch(/invalid \.tapy/i);

    const badHistory = { ...valid };
    const historyPath = Object.keys(valid).find((path) =>
      path.startsWith(".tapy/history/")
    );
    expect(historyPath).toBeTruthy();
    if (historyPath) badHistory[historyPath] += "not-json\n";
    const badHistoryResult = await parseNotebookZip(
      zipSync(zippable(badHistory))
    );
    expect(badHistoryResult).toMatchObject({ ok: false });
    if (!badHistoryResult.ok)
      expect(badHistoryResult.error).toMatch(/history/i);

    // A valid archive still parses after the rejected attempts.
    const stillValid = await parseNotebookZip(validZip);
    expect(stillValid.ok).toBe(true);
  });

  it("rejects path traversal and unsafe or unallowed paths in the central directory", async () => {
    const valid = migrationFiles();
    const traversal = await parseNotebookZip(
      zipSync(zippable({ ...valid, "../evil.tapy": "x" }))
    );
    expect(traversal).toMatchObject({ ok: false });
    if (!traversal.ok)
      expect(traversal.error).toMatch(/unsafe path|unexpected/i);

    const absolute = await parseNotebookZip(
      zipSync(zippable({ ...valid, "/etc/evil.tapy": "x" }))
    );
    expect(absolute).toMatchObject({ ok: false });

    const backslash = await parseNotebookZip(
      zipSync(zippable({ ...valid, "..\\evil.tapy": "x" }))
    );
    expect(backslash).toMatchObject({ ok: false });
  });

  it("exposes a small path allow-list and a safe export filename", () => {
    expect(isAllowedNotebookZipPath(".tapy/notebook.json")).toBe(true);
    expect(isAllowedNotebookZipPath(".tapy/tombstones.json")).toBe(true);
    expect(isAllowedNotebookZipPath(".tapy/history/alpha.jsonl")).toBe(true);
    expect(isAllowedNotebookZipPath(".tapy/conflicts/a.tapy")).toBe(true);
    expect(isAllowedNotebookZipPath(".tapy/conflicts/archive/a.tapy")).toBe(
      true
    );
    expect(isAllowedNotebookZipPath(".tapy/trash/a.tapy")).toBe(true);
    expect(isAllowedNotebookZipPath("Alpha.tapy")).toBe(true);
    expect(isAllowedNotebookZipPath("../evil.tapy")).toBe(false);
    expect(isAllowedNotebookZipPath(".tapy/other.json")).toBe(false);
    expect(isAllowedNotebookZipPath("readme.txt")).toBe(false);
    expect(buildNotebookZipFileName('My: "Notebook"?')).toBe(
      "My- -Notebook--.zip"
    );
    expect(buildNotebookZipFileName(null)).toBe("Tapy Notebook.zip");
    expect(new NotebookZipError("x").name).toBe("NotebookZipError");
  });
});
