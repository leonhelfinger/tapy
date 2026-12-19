import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import {
  MemoryNotebookAdapter,
  type NotebookAdapter,
} from "@/lib/notebook/notebook-adapter";
import { parseTapyFile, serializeTapyFile } from "@/lib/notebook/tapy-format";
import { parseNotebookManifest } from "@/lib/notebook/notebook-manifest";

const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    store: {
      state: null as StoredWorkspaceState | null,
      tombstones: [] as Array<{ id: string; deletedAt: number }>,
      settings: { language: "en" } as unknown,
      listeners,
    },
    tauri: {
      adapter: null as NotebookAdapter | null,
      folderPath:
        "/Users/tester/Library/Mobile Documents/com~apple~CloudDocs/Tapy",
    },
  };
});

vi.mock("@/hooks/sheets/sheets-store", () => ({
  getClientSnapshot: () => h.store.state,
  commitWorkspaceState: (
    next: StoredWorkspaceState,
    _options?: { replace?: boolean }
  ) => {
    h.store.state = next;
    [...h.store.listeners].forEach((listener) => listener());
  },
  subscribeToStore: (listener: () => void) => {
    h.store.listeners.add(listener);
    return () => {
      h.store.listeners.delete(listener);
    };
  },
  updateSingleSheet: (
    sheetId: string,
    updater: (
      sheet: StoredWorkspaceState["sheets"][number]
    ) => StoredWorkspaceState["sheets"][number]
  ) => {
    if (!h.store.state) return;
    h.store.state = {
      ...h.store.state,
      sheets: h.store.state.sheets.map((sheet) =>
        sheet.id === sheetId ? updater(sheet) : sheet
      ),
    };
    [...h.store.listeners].forEach((listener) => listener());
  },
}));

vi.mock("@/hooks/sheets/sheets-storage", () => ({
  loadTombstoneRecords: () => h.store.tombstones,
  replaceTombstoneRecords: (
    records: ReadonlyArray<{ id: string; deletedAt: number }>
  ) => {
    h.store.tombstones = [...records];
  },
}));

vi.mock("@/lib/settings-store", () => ({
  getClientSettingsSnapshot: () => h.store.settings,
  updateSettings: (next: unknown) => {
    h.store.settings = next;
  },
}));

vi.mock("@/lib/notebook/tauri-notebook-adapter", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/notebook/tauri-notebook-adapter")
    >();
  return {
    ...actual,
    isTauriNotebookRuntime: () => true,
    allowTauriNotebookFolder: async () => undefined,
    pickNotebookFolder: async () => h.tauri.folderPath,
    createTauriNotebookAdapter: () => {
      if (!h.tauri.adapter) throw new Error("test adapter not set");
      return h.tauri.adapter;
    },
  };
});

const CONFIG_KEY = "tapy.notebook.config.v1";
const BACKUP_KEY = "tapy.notebook.local-backup.v1";

function initialWorkspace(): StoredWorkspaceState {
  return {
    sheets: [
      {
        id: "alpha",
        title: "Alpha",
        content: "1 + 1\n",
        updatedAt: 1000,
        folderId: "folder-general",
        tagIds: ["tag-1"],
        history: [
          {
            id: "h1",
            timestamp: 900,
            title: "Alpha",
            content: "1",
            characterCount: 1,
            wordCount: 1,
          },
        ],
      },
      {
        id: "beta",
        title: "Beta",
        content: "2 + 2",
        updatedAt: 1100,
        folderId: "folder-general",
      },
    ],
    folders: [{ id: "folder-general", name: "Allgemein", createdAt: 0 }],
    tags: [{ id: "tag-1", name: "Tax", color: "blue" }],
    activeSheetId: "alpha",
    openTabSheetIds: ["alpha", "beta"],
    viewMode: "list",
    revision: 7,
  };
}

function installWindow(): Map<string, string> {
  const storage = new Map<string, string>();
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (key: string) => (storage.has(key) ? storage.get(key)! : null),
      setItem: (key: string, value: string) => {
        storage.set(key, String(value));
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  return storage;
}

type SessionModule = typeof import("@/lib/notebook/notebook-session");
let session: SessionModule | null = null;
let storage: Map<string, string>;
let memory: MemoryNotebookAdapter;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function notifyStore(): void {
  [...h.store.listeners].forEach((listener) => listener());
}

function editLocalSheet(
  sheetId: string,
  content: string,
  updatedAt: number
): void {
  if (!h.store.state) return;
  h.store.state = {
    ...h.store.state,
    sheets: h.store.state.sheets.map((sheet) =>
      sheet.id === sheetId
        ? {
            ...sheet,
            content,
            updatedAt,
            history: [
              {
                id: `change-${updatedAt}`,
                timestamp: updatedAt,
                title: sheet.title,
                content,
                characterCount: content.length,
                wordCount: content.split(/\s+/).filter(Boolean).length,
              },
              ...(sheet.history ?? []),
            ],
          }
        : sheet
    ),
  };
  notifyStore();
}

async function migrateToActiveNotebook(): Promise<{
  alphaPath: string;
  rawNote: string;
}> {
  session = await import("@/lib/notebook/notebook-session");
  await session.initializeNotebookSession();
  h.tauri.folderPath = "/Users/tester/iCloud/Tapy";
  await session.chooseNotebookFolder();
  expect(session.getNotebookSessionSnapshot().phase).toBe("pending-folder");
  await session.migrateWorkspaceToPendingFolder();
  expect(session.getNotebookSessionSnapshot().phase).toBe("active");
  const snapshot = memory.snapshot();
  const alphaPath = Object.keys(snapshot).find((path) => {
    if (!path.endsWith(".tapy") || path.startsWith(".tapy/")) return false;
    const parsed = parseTapyFile(snapshot[path]);
    return parsed.ok && parsed.note.id === "alpha";
  });
  if (!alphaPath) throw new Error("alpha note not found");
  return { alphaPath, rawNote: snapshot[alphaPath] };
}

beforeEach(() => {
  vi.resetModules();
  storage = installWindow();
  storage.clear();
  h.store.state = initialWorkspace();
  h.store.tombstones = [{ id: "gone", deletedAt: 500 }];
  h.store.settings = { language: "en" };
  h.store.listeners.clear();
  memory = new MemoryNotebookAdapter({ now: () => 5000 });
  h.tauri.adapter = memory;
  h.tauri.folderPath = "/Users/tester/iCloud/Tapy";
  session = null;
});

afterEach(() => {
  session?.switchToLocalStorage();
  session = null;
  h.store.listeners.clear();
});

describe("Notebook Phase 2 — session lifecycle and conflict flow", () => {
  it("prompts to re-link when the persisted folder no longer has a notebook, without touching local data", async () => {
    storage.set(
      CONFIG_KEY,
      JSON.stringify({
        folderPath: "/Volumes/Gone/Tapy",
        folderName: "Tapy",
        activatedAt: 1,
        lastOpenedAt: 2,
      })
    );
    session = await import("@/lib/notebook/notebook-session");
    const before = JSON.stringify(h.store.state);
    await session.initializeNotebookSession();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      supported: true,
      phase: "relink",
      folderPath: "/Volumes/Gone/Tapy",
      retryable: false,
    });
    expect(JSON.stringify(h.store.state)).toBe(before);
    expect(storage.get(CONFIG_KEY)).not.toBeNull();
    session.switchToLocalStorage();
    expect(session.getNotebookSessionSnapshot().phase).toBe("local");
    expect(storage.get(CONFIG_KEY)).toBeUndefined();
  });

  it("migrates through verification, activates the notebook and writes live edits through", async () => {
    const { alphaPath, rawNote } = await migrateToActiveNotebook();
    expect(parseTapyFile(rawNote).ok).toBe(true);
    expect(storage.get(CONFIG_KEY)).not.toBeNull();
    expect(storage.get(BACKUP_KEY)).not.toBeNull();
    expect(session?.getNotebookSessionSnapshot()).toMatchObject({
      phase: "active",
      pendingFolderPath: null,
      conflicts: [],
      localBackupAvailable: true,
    });
    // The local backup holds the pre-migration workspace.
    const backup = JSON.parse(storage.get(BACKUP_KEY)!) as {
      workspace: StoredWorkspaceState;
    };
    expect(backup.workspace.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "1 + 1\n"
    );
    expect(memory.snapshot()[alphaPath]).toBe(rawNote);

    editLocalSheet("alpha", "3 + 3", 2000);
    await sleep(500);
    const saved = parseTapyFile(memory.snapshot()[alphaPath]);
    expect(saved.ok).toBe(true);
    if (saved.ok) {
      expect(saved.note.body).toBe("3 + 3");
      expect(saved.note.updatedAt).toBe(2000);
    }
    expect(session?.getNotebookSessionSnapshot().error).toBeNull();
    const historyRaw = memory.snapshot()[".tapy/history/alpha.jsonl"];
    expect(historyRaw).toContain("change-2000");
    const historyLines = historyRaw
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(historyLines.map((entry) => entry.id)).toEqual([
      "h1",
      "change-2000",
    ]);

    // Folder and tag definitions created in the workspace are written to the manifest.
    h.store.state = {
      ...h.store.state!,
      folders: [
        ...h.store.state!.folders,
        { id: "folder-work", name: "Work", createdAt: 5 },
      ],
      tags: [
        ...(h.store.state!.tags ?? []),
        { id: "tag-new", name: "New tag", color: "green" },
      ],
    };
    notifyStore();
    await sleep(500);
    const manifest = parseNotebookManifest(
      memory.snapshot()[".tapy/notebook.json"]
    );
    expect(manifest.ok).toBe(true);
    if (manifest.ok) {
      expect(
        manifest.manifest.folders.some((f) => f.id === "folder-work")
      ).toBe(true);
      expect(manifest.manifest.tags?.some((t) => t.id === "tag-new")).toBe(
        true
      );
    }
  });

  it("turns a live edit into a conflict copy when the file changed externally, then Keep Mine resolves it", async () => {
    const { alphaPath, rawNote } = await migrateToActiveNotebook();
    const parsed = parseTapyFile(rawNote);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const externalNote = {
      ...parsed.note,
      body: "external edit",
      updatedAt: 3000,
    };
    const externalSerialized = serializeTapyFile(externalNote);
    expect(externalSerialized.ok).toBe(true);
    if (!externalSerialized.ok) return;
    memory.writeExternal(alphaPath, externalSerialized.text);

    editLocalSheet("alpha", "my live edit", 2000);
    await sleep(500);

    const afterConflict = session?.getNotebookSessionSnapshot();
    expect(afterConflict?.conflicts.length).toBe(1);
    expect(afterConflict?.conflicts[0].sheetId).toBe("alpha");
    const conflictPath = afterConflict!.conflicts[0].path;
    expect(conflictPath.startsWith(".tapy/conflicts/")).toBe(true);
    const conflictRaw = memory.snapshot()[conflictPath];
    const conflictNote = parseTapyFile(conflictRaw);
    expect(conflictNote.ok && conflictNote.note.body).toBe("my live edit");
    // The external file was not overwritten by the losing live edit.
    const externalMain = parseTapyFile(memory.snapshot()[alphaPath]);
    expect(externalMain.ok && externalMain.note.body).toBe("external edit");

    const kept = await session!.keepMineForConflict("alpha", conflictPath);
    expect(kept).toBe(true);
    expect(session?.getNotebookSessionSnapshot().conflicts).toEqual([]);
    const finalMain = parseTapyFile(memory.snapshot()[alphaPath]);
    expect(finalMain.ok && finalMain.note.body).toBe("my live edit");
    expect(memory.snapshot()[conflictPath]).toBeUndefined();
    expect(
      Object.keys(memory.snapshot()).some((path) =>
        path.startsWith(".tapy/conflicts/archive/")
      )
    ).toBe(true);
  });

  it("adopts an external change on poll when the local workspace is clean", async () => {
    const { alphaPath, rawNote } = await migrateToActiveNotebook();
    const parsed = parseTapyFile(rawNote);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const serialized = serializeTapyFile({
      ...parsed.note,
      body: "changed on another device",
      updatedAt: 3500,
    });
    expect(serialized.ok).toBe(true);
    if (!serialized.ok) return;
    memory.writeExternal(alphaPath, serialized.text);
    await session!.checkNotebookNow();
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "changed on another device"
    );
    expect(session?.getNotebookSessionSnapshot().conflicts).toEqual([]);
  });

  it("does not let a poll refresh the baseline before a pending local edit, so the edit produces a conflict copy", async () => {
    const { alphaPath, rawNote } = await migrateToActiveNotebook();
    const parsed = parseTapyFile(rawNote);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    // Establish the monitor signature, then make an external + local change
    // and poll before the debounced sync runs.
    await session!.checkNotebookNow();
    const serialized = serializeTapyFile({
      ...parsed.note,
      body: "external while editing",
      updatedAt: 3600,
    });
    expect(serialized.ok).toBe(true);
    if (!serialized.ok) return;
    memory.writeExternal(alphaPath, serialized.text);
    editLocalSheet("alpha", "local while editing", 3700);
    await session!.checkNotebookNow();
    await sleep(500);
    const snapshot = session?.getNotebookSessionSnapshot();
    expect(snapshot?.conflicts.length).toBe(1);
    expect(snapshot?.conflicts[0].sheetId).toBe("alpha");
    const conflictCopy = parseTapyFile(
      memory.snapshot()[snapshot!.conflicts[0].path]
    );
    expect(conflictCopy.ok && conflictCopy.note.body).toBe(
      "local while editing"
    );
    const main = parseTapyFile(memory.snapshot()[alphaPath]);
    expect(main.ok && main.note.body).toBe("external while editing");
  });

  it("moves a trashed note into .tapy/trash and restores it to the root", async () => {
    await migrateToActiveNotebook();
    h.store.state = {
      ...h.store.state!,
      sheets: h.store.state!.sheets.map((sheet) =>
        sheet.id === "beta" ? { ...sheet, deletedAt: 5000 } : sheet
      ),
    };
    notifyStore();
    await sleep(500);
    let snapshot = memory.snapshot();
    const trashPath = Object.keys(snapshot).find((path) => {
      if (!path.startsWith(".tapy/trash/") || !path.endsWith(".tapy"))
        return false;
      const parsed = parseTapyFile(snapshot[path]);
      return parsed.ok && parsed.note.id === "beta";
    });
    expect(trashPath).toBeDefined();
    expect(
      Object.keys(snapshot).some((path) => {
        if (!path.endsWith(".tapy") || path.startsWith(".tapy/")) return false;
        const parsed = parseTapyFile(snapshot[path]);
        return parsed.ok && parsed.note.id === "beta";
      })
    ).toBe(false);
    expect(trashPath && parseTapyFile(snapshot[trashPath]).ok).toBe(true);

    h.store.state = {
      ...h.store.state!,
      sheets: h.store.state!.sheets.map((sheet) => {
        if (sheet.id !== "beta") return sheet;
        const { deletedAt: _deletedAt, ...rest } = sheet;
        return rest;
      }),
    };
    notifyStore();
    await sleep(500);
    snapshot = memory.snapshot();
    const restoredPath = Object.keys(snapshot).find((path) => {
      if (!path.endsWith(".tapy") || path.startsWith(".tapy/")) return false;
      const parsed = parseTapyFile(snapshot[path]);
      return parsed.ok && parsed.note.id === "beta";
    });
    expect(restoredPath).toBeDefined();
    if (restoredPath) {
      const restored = parseTapyFile(snapshot[restoredPath]);
      expect(restored.ok && restored.note.trashed).toBe(false);
    }
    expect(
      Object.keys(snapshot).some((path) => {
        if (!path.startsWith(".tapy/trash/") || !path.endsWith(".tapy"))
          return false;
        const parsed = parseTapyFile(snapshot[path]);
        return parsed.ok && parsed.note.id === "beta";
      })
    ).toBe(false);
  });

  it("restores the local backup and keeps it until explicitly cleared", async () => {
    await migrateToActiveNotebook();
    editLocalSheet("alpha", "notebook edit", 4000);
    await sleep(500);
    expect(memory.snapshot()[".tapy/notebook.json"]).toBeDefined();

    expect(session!.restoreLocalBackup()).toBe(true);
    expect(session!.getNotebookSessionSnapshot()).toMatchObject({
      phase: "local",
      localBackupAvailable: true,
    });
    expect(storage.get(CONFIG_KEY)).toBeUndefined();
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "1 + 1\n"
    );
    expect(storage.get(BACKUP_KEY)).not.toBeNull();
    session!.clearLocalBackup();
    expect(storage.get(BACKUP_KEY)).toBeUndefined();
    expect(session!.getNotebookSessionSnapshot().localBackupAvailable).toBe(
      false
    );
  });
});
