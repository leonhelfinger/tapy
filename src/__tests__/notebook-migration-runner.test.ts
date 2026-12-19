import { describe, expect, it } from "vitest";
import {
  MemoryNotebookAdapter,
  NotebookRepository,
} from "@/lib/notebook/notebook-adapter";
import {
  createEmptyNotebook,
  runNotebookMigration,
} from "@/lib/notebook/notebook-migration-runner";
import { NOTEBOOK_MANIFEST_PATH } from "@/lib/notebook/notebook-manifest";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import { mergeStoredSettings } from "@/lib/settings-store";

const NOW = 1_800_000_000_000;

function workspace(): StoredWorkspaceState {
  return {
    sheets: [
      {
        id: "alpha",
        title: "Alpha 💰",
        content: "1 + 1\n",
        updatedAt: NOW - 100,
        folderId: "folder-general",
        tagIds: ["tag-1"],
        history: [
          {
            id: "h2",
            timestamp: NOW - 50,
            title: "Alpha 💰",
            content: "1 + 1",
            characterCount: 5,
            wordCount: 3,
          },
          {
            id: "h1",
            timestamp: NOW - 200,
            title: "Alpha",
            content: "1",
            characterCount: 1,
            wordCount: 1,
          },
        ],
      },
      {
        id: "trash-1",
        title: "Trashed",
        content: "old",
        updatedAt: NOW - 200,
        deletedAt: NOW - 150,
      },
    ],
    folders: [{ id: "folder-general", name: "Allgemein", createdAt: 0 }],
    tags: [{ id: "tag-1", name: "Tax", color: "blue" }],
    activeSheetId: "alpha",
    viewMode: "list",
    openTabSheetIds: ["alpha"],
    revision: 4,
  };
}

describe("Notebook Phase 2 — verified migration runner", () => {
  it("writes the tree, reads it back, verifies counts and returns a summary", async () => {
    const adapter = new MemoryNotebookAdapter({ now: () => NOW });
    const settings = mergeStoredSettings({ language: "en" });
    const tombstones = [{ id: "gone-1", deletedAt: NOW - 1000 }];
    const result = await runNotebookMigration({
      adapter,
      workspace: workspace(),
      settings,
      tombstones,
      notebookName: "iCloud Notebook",
      now: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.summary).toMatchObject({
      noteCount: 2,
      activeCount: 1,
      trashedCount: 1,
      historyFileCount: 1,
      tombstoneCount: 1,
    });
    expect(result.summary.fileCount).toBe(
      Object.keys(result.migration.files).length
    );
    expect(await adapter.exists(NOTEBOOK_MANIFEST_PATH)).toBe(true);
    const loaded = await new NotebookRepository(adapter).loadNotebook();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.notebook.manifest.name).toBe("iCloud Notebook");
      expect(loaded.notebook.manifest.settings?.language).toBe("en");
      expect(loaded.notebook.notes.map((note) => note.id)).toEqual(["alpha"]);
      expect(loaded.notebook.trashedNotes.map((note) => note.id)).toEqual([
        "trash-1",
      ]);
      expect(loaded.notebook.tombstones.map((t) => t.id)).toEqual(["gone-1"]);
    }
  });

  it("aborts cleanly on a write failure, removes written files and leaves the workspace untouched", async () => {
    const adapter = new MemoryNotebookAdapter({ now: () => NOW });
    const before = adapter.snapshot();
    adapter.injectNextWriteFailure({
      path: ".tapy/history/alpha.jsonl",
      mode: "before",
    });
    const result = await runNotebookMigration({
      adapter,
      workspace: workspace(),
      now: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("write failure");
    expect(result.cleanupFailed).toBe(false);
    expect(result.writtenPaths.length).toBeGreaterThan(0);
    // The manifest/tombstones written before the failure were removed again.
    expect(adapter.snapshot()).toEqual(before);
    expect(await adapter.exists(NOTEBOOK_MANIFEST_PATH)).toBe(false);
    // Running again without the fault succeeds.
    const retry = await runNotebookMigration({
      adapter,
      workspace: workspace(),
      now: NOW,
    });
    expect(retry.ok).toBe(true);
  });

  it("aborts before writing when a legacy sheet id is malformed", async () => {
    const adapter = new MemoryNotebookAdapter({ now: () => NOW });
    const base = workspace();
    const bad: StoredWorkspaceState = {
      ...base,
      sheets: [{ ...base.sheets[0], id: "Bad:Id" }, ...base.sheets.slice(1)],
    };
    const result = await runNotebookMigration({
      adapter,
      workspace: bad,
      now: NOW,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/invalid sheet id/i);
    expect(result.writtenPaths).toEqual([]);
    expect(adapter.snapshot()).toEqual({});
  });

  it("refuses an existing notebook or a non-empty folder without changing anything", async () => {
    const existing = new MemoryNotebookAdapter();
    existing.writeExternal(NOTEBOOK_MANIFEST_PATH, "{}");
    const before = existing.snapshot();
    const refused = await runNotebookMigration({
      adapter: existing,
      workspace: workspace(),
      now: NOW,
    });
    expect(refused).toMatchObject({ ok: false });
    expect(existing.snapshot()).toEqual(before);

    const nonEmpty = new MemoryNotebookAdapter();
    nonEmpty.writeExternal("Important.txt", "do not touch");
    const beforeNonEmpty = nonEmpty.snapshot();
    const refusedNonEmpty = await runNotebookMigration({
      adapter: nonEmpty,
      workspace: workspace(),
      now: NOW,
    });
    expect(refusedNonEmpty).toMatchObject({ ok: false });
    expect(nonEmpty.snapshot()).toEqual(beforeNonEmpty);
  });

  it("creates an empty notebook through the same verified path", async () => {
    const adapter = new MemoryNotebookAdapter({ now: () => NOW });
    const result = await createEmptyNotebook({
      adapter,
      notebookName: "Fresh Notebook",
      now: NOW,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.summary).toMatchObject({
      noteCount: 0,
      activeCount: 0,
      trashedCount: 0,
    });
    const loaded = await new NotebookRepository(adapter).loadNotebook();
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.notebook.notes).toEqual([]);
      expect(loaded.notebook.trashedNotes).toEqual([]);
      expect(loaded.notebook.manifest.name).toBe("Fresh Notebook");
    }
  });
});
