import { describe, expect, it } from "vitest";
import {
  noteFromSheet,
  workspaceFromNotebook,
} from "@/lib/notebook/notebook-workspace";
import type { LoadedNotebook } from "@/lib/notebook/notebook-adapter";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import { TAPY_FORMAT_VERSION, type TapyNote } from "@/lib/notebook/tapy-format";
import type { NotebookHistoryEntry } from "@/lib/notebook/notebook-manifest";

function note(id: string, overrides: Partial<TapyNote> = {}): TapyNote {
  return {
    id,
    title: id,
    folder: "folder-general",
    tags: [],
    createdAt: 10,
    updatedAt: 20,
    pinned: false,
    trashed: false,
    formatVersion: TAPY_FORMAT_VERSION,
    unknownFrontmatter: {},
    body: `${id} body`,
    ...overrides,
  };
}

const loaded: LoadedNotebook = {
  manifest: {
    kind: "tapy-notebook",
    version: 1,
    name: "N",
    id: "notebook-1",
    folders: [
      {
        id: "folder-general",
        name: "Allgemein",
        isCollapsed: false,
        createdAt: 0,
      },
      { id: "folder-work", name: "Work", createdAt: 1 },
    ],
    tags: [{ id: "tag-1", name: "Tax", color: "blue" }],
    createdAt: 1,
    updatedAt: 2,
  },
  notes: [
    note("alpha", {
      title: "Alpha",
      folder: "folder-work",
      tags: ["tag-1"],
      pinned: true,
      body: "a",
    }),
    note("beta"),
  ],
  trashedNotes: [
    note("trash", {
      title: "Trash",
      trashed: true,
      unknownFrontmatter: { deletedAt: 999 },
    }),
  ],
  tombstones: [],
  conflicts: [],
  issues: [],
};

const previous: StoredWorkspaceState = {
  sheets: [],
  folders: [],
  activeSheetId: "beta",
  viewMode: "list",
  openTabSheetIds: ["alpha", "beta"],
  tags: [],
  revision: 5,
};

const history: NotebookHistoryEntry[] = [
  {
    id: "h1",
    timestamp: 1,
    title: "old",
    content: "o",
    characterCount: 1,
    wordCount: 1,
  },
  {
    id: "h2",
    timestamp: 2,
    title: "new",
    content: "n",
    characterCount: 1,
    wordCount: 1,
  },
];

describe("Notebook Phase 2 — workspace <-> notebook conversion", () => {
  it("maps active, trashed, history, tags, pinned and unknown fields into sheets", () => {
    const workspace = workspaceFromNotebook(
      loaded,
      { alpha: history },
      previous
    );
    expect(workspace.activeSheetId).toBe("beta");
    expect(workspace.openTabSheetIds).toEqual(["alpha", "beta"]);
    expect(workspace.revision).toBe(5);
    expect(workspace.folders.map((f) => f.id)).toContain("folder-work");
    expect(workspace.tags).toEqual(loaded.manifest.tags);
    expect(workspace.sheets.map((s) => s.id)).toEqual([
      "alpha",
      "beta",
      "trash",
    ]);

    const alpha = workspace.sheets[0];
    expect(alpha).toMatchObject({
      title: "Alpha",
      content: "a",
      folderId: "folder-work",
      tagIds: ["tag-1"],
      isFavorite: true,
      updatedAt: 20,
    });
    // Sidecar chronological history becomes Tapy's newest-first sheet history.
    expect(alpha.history?.map((entry) => entry.id)).toEqual(["h2", "h1"]);

    const trash = workspace.sheets.find((s) => s.id === "trash");
    expect(trash?.deletedAt).toBe(999);
    expect(trash?.history).toBeUndefined();
    const beta = workspace.sheets.find((s) => s.id === "beta");
    expect(beta?.history).toBeUndefined();
  });

  it("falls back to the first active sheet when the previous active sheet disappeared", () => {
    const workspace = workspaceFromNotebook(
      loaded,
      {},
      { ...previous, activeSheetId: "gone", openTabSheetIds: ["gone"] }
    );
    expect(workspace.activeSheetId).toBe("alpha");
    expect(workspace.openTabSheetIds).toEqual(["alpha"]);
  });

  it("noteFromSheet preserves unknown frontmatter and mirrors trash/folder/tag fields", () => {
    const base = note("alpha", {
      unknownFrontmatter: { futureField: "keep", deletedAt: 5, isLocked: true },
      createdAt: 10,
      tags: ["old"],
    });
    const desired = noteFromSheet(
      {
        id: "alpha",
        title: "New title",
        content: "new body",
        updatedAt: 55,
        folderId: "folder-work",
        tagIds: ["tag-1"],
        isFavorite: true,
        isLocked: false,
      },
      base
    );
    expect(desired).toMatchObject({
      id: "alpha",
      title: "New title",
      body: "new body",
      folder: "folder-work",
      tags: ["tag-1"],
      updatedAt: 55,
      pinned: true,
      trashed: false,
      createdAt: 10,
    });
    expect(desired.unknownFrontmatter.futureField).toBe("keep");
    expect(desired.unknownFrontmatter.isLocked).toBe(false);
    expect("deletedAt" in desired.unknownFrontmatter).toBe(false);

    const trashed = noteFromSheet(
      {
        id: "alpha",
        title: "T",
        content: "",
        updatedAt: 60,
        deletedAt: 50,
      },
      base
    );
    expect(trashed.trashed).toBe(true);
    expect(trashed.unknownFrontmatter.deletedAt).toBe(50);
  });
});
