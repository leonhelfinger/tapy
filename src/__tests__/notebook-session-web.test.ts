import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IDBFactory } from "fake-indexeddb";
import { strToU8, zipSync } from "fflate";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import {
  MemoryNotebookAdapter,
  type NotebookAdapter,
} from "@/lib/notebook/notebook-adapter";
import { migrateWorkspaceToNotebook } from "@/lib/notebook/notebook-migration";
import { parseTapyFile } from "@/lib/notebook/tapy-format";
import {
  parseNotebookZip,
  collectNotebookTreeFiles,
} from "@/lib/notebook/notebook-zip";
import { createIndexedDbNotebookAdapter } from "@/lib/notebook/web-fallback-notebook";

const h = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  const windowListeners = new Map<string, Set<(event?: unknown) => void>>();
  return {
    store: {
      state: null as StoredWorkspaceState | null,
      tombstones: [] as Array<{ id: string; deletedAt: number }>,
      settings: { language: "en" } as unknown,
      listeners,
    },
    fsa: {
      handle: { kind: "directory" as const, name: "Cloud Notebook" },
      adapter: null as NotebookAdapter | null,
      permission: "granted" as "granted" | "prompt" | "denied",
    },
    windowListeners,
  };
});

vi.mock("@/hooks/sheets/sheets-store", () => ({
  getClientSnapshot: () => h.store.state,
  commitWorkspaceState: (next: StoredWorkspaceState) => {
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

vi.mock("@/lib/notebook/fsa-notebook-adapter", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/lib/notebook/fsa-notebook-adapter")
    >();
  return {
    ...actual,
    pickFsaNotebookFolder: async () => h.fsa.handle,
    createFsaNotebookAdapter: () => {
      if (!h.fsa.adapter) throw new Error("test FSA adapter not set");
      return h.fsa.adapter;
    },
    queryFsaPermission: async () => h.fsa.permission,
    requestFsaPermission: async () => {
      h.fsa.permission = "granted";
      return h.fsa.permission;
    },
    persistFsaNotebookHandle: async () => undefined,
    loadPersistedFsaNotebookHandle: async () => h.fsa.handle,
    forgetPersistedFsaNotebookHandle: async () => undefined,
  };
});

type SessionModule = typeof import("@/lib/notebook/notebook-session");
let session: SessionModule | null = null;
let storage: Map<string, string>;
let fakeWindow: {
  localStorage: {
    getItem: (key: string) => string | null;
    setItem: (key: string, value: string) => void;
    removeItem: (key: string) => void;
  };
  addEventListener: (type: string, listener: (event?: unknown) => void) => void;
  removeEventListener: (
    type: string,
    listener: (event?: unknown) => void
  ) => void;
  dispatch: (type: string) => void;
  showDirectoryPicker?: () => Promise<unknown>;
};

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

function installWindow(withFsa: boolean): void {
  storage = new Map();
  const localStorage = {
    getItem: (key: string) => (storage.has(key) ? storage.get(key)! : null),
    setItem: (key: string, value: string) => {
      storage.set(key, String(value));
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  };
  fakeWindow = {
    localStorage,
    addEventListener: (type, listener) => {
      if (!h.windowListeners.has(type)) h.windowListeners.set(type, new Set());
      h.windowListeners.get(type)!.add(listener);
    },
    removeEventListener: (type, listener) => {
      h.windowListeners.get(type)?.delete(listener);
    },
    dispatch: (type) => {
      [...(h.windowListeners.get(type) ?? [])].forEach((listener) =>
        listener({ type })
      );
    },
    ...(withFsa ? { showDirectoryPicker: async () => h.fsa.handle } : {}),
  };
  (globalThis as { window?: unknown }).window = fakeWindow;
}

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
      sheet.id === sheetId ? { ...sheet, content, updatedAt } : sheet
    ),
  };
  notifyStore();
}

function migrationFiles(): Record<string, string> {
  return migrateWorkspaceToNotebook(
    {
      workspace: initialWorkspace(),
      tombstones: [{ id: "gone", deletedAt: 500 }],
    },
    { notebookId: "nb-web-test", notebookName: "Cloud Notebook", now: 2000 }
  ).files;
}

async function seedMemoryFiles(
  memory: MemoryNotebookAdapter,
  files: Record<string, string>
): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    await memory.writeFileAtomic(path, content);
  }
}

async function migrateToActiveFsa(): Promise<{
  memory: MemoryNotebookAdapter;
}> {
  installWindow(true);
  h.windowListeners.clear();
  const memory = new MemoryNotebookAdapter({ now: () => 5000 });
  h.fsa.adapter = memory;
  h.fsa.permission = "granted";
  h.fsa.handle = { kind: "directory", name: "Cloud Notebook" };
  session = await import("@/lib/notebook/notebook-session");
  await session.initializeNotebookSession();
  await session.chooseNotebookFolder();
  expect(session.getNotebookSessionSnapshot()).toMatchObject({
    runtime: "fsa",
    phase: "pending-folder",
    pendingBackend: "fsa",
  });
  await session.migrateWorkspaceToPendingFolder();
  expect(session.getNotebookSessionSnapshot()).toMatchObject({
    phase: "active",
    backend: "fsa",
    folderName: "Cloud Notebook",
  });
  return { memory };
}

beforeEach(() => {
  vi.resetModules();
  Object.defineProperty(globalThis, "indexedDB", {
    configurable: true,
    value: new IDBFactory(),
  });
  installWindow(false);
  h.windowListeners.clear();
  h.store.state = initialWorkspace();
  h.store.tombstones = [{ id: "gone", deletedAt: 500 }];
  h.store.settings = { language: "en" };
  h.store.listeners.clear();
  h.fsa.adapter = new MemoryNotebookAdapter({ now: () => 5000 });
  h.fsa.permission = "granted";
  h.fsa.handle = { kind: "directory", name: "Cloud Notebook" };
  session = null;
});

afterEach(() => {
  session?.switchToLocalStorage();
  session = null;
  h.store.listeners.clear();
});

describe("Notebook Phase 4/5 — FSA session reconnect", () => {
  it("turns a focus permission loss into Reconnect, then syncs edits made while disconnected", async () => {
    const { memory } = await migrateToActiveFsa();
    editLocalSheet("alpha", "edit before disconnect", 3000);
    await sleep(500);

    h.fsa.permission = "prompt";
    expect(h.windowListeners.get("focus")?.size ?? 0).toBeGreaterThan(0);
    fakeWindow.dispatch("focus");
    await sleep(20);
    expect(session?.getNotebookSessionSnapshot()).toMatchObject({
      phase: "reconnect",
      backend: "fsa",
      retryable: true,
      error: null,
    });
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "edit before disconnect"
    );

    editLocalSheet("alpha", "edit while disconnected", 4000);
    await sleep(80);
    expect(session?.getNotebookSessionSnapshot().phase).toBe("reconnect");
    // queue is paused while disconnected; the canonical file still has the old body
    const alphaPath = Object.keys(memory.snapshot()).find((path) => {
      if (!path.endsWith(".tapy") || path.startsWith(".tapy/")) return false;
      const parsed = parseTapyFile(memory.snapshot()[path]);
      return parsed.ok && parsed.note.id === "alpha";
    });
    expect(alphaPath).toBeDefined();

    await session!.reconnectNotebookFolder();
    expect(session?.getNotebookSessionSnapshot()).toMatchObject({
      phase: "active",
      backend: "fsa",
      retryable: false,
      error: null,
    });
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "edit while disconnected"
    );
    if (alphaPath) {
      expect(memory.snapshot()[alphaPath]).toContain("edit while disconnected");
    }
    expect(session?.getNotebookSessionSnapshot().conflicts).toEqual([]);
  });

  it("shows Reconnect after reload when permission is prompt, without wiping the on-screen workspace", async () => {
    const memory = new MemoryNotebookAdapter({ now: () => 5000 });
    await seedMemoryFiles(memory, migrationFiles());
    h.fsa.adapter = memory;
    h.fsa.permission = "prompt";
    installWindow(true);
    storage.set(
      CONFIG_KEY,
      JSON.stringify({
        kind: "fsa",
        folderName: "Cloud Notebook",
        activatedAt: 1,
        lastOpenedAt: 2,
      })
    );
    session = await import("@/lib/notebook/notebook-session");
    const before = JSON.stringify(h.store.state);
    await session.initializeNotebookSession();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      runtime: "fsa",
      phase: "reconnect",
      backend: "fsa",
      folderPath: null,
      folderName: "Cloud Notebook",
      retryable: true,
      error: null,
    });
    expect(JSON.stringify(h.store.state)).toBe(before);
    expect(storage.get(CONFIG_KEY)).not.toBeUndefined();

    await session.reconnectNotebookFolder();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      phase: "active",
      backend: "fsa",
    });
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "1 + 1\n"
    );
  });
});

describe("Notebook Phase 4/5 — IndexedDB fallback session", () => {
  it("migrates, writes through, exports an editable ZIP, imports it, rejects bad ZIPs and reopens after switching local", async () => {
    session = await import("@/lib/notebook/notebook-session");
    await session.initializeNotebookSession();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      runtime: "indexeddb",
      supported: true,
      phase: "local",
      browserNotebookAvailable: false,
    });

    await session.migrateWorkspaceToBrowserStorage();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      phase: "active",
      backend: "indexeddb",
      browserNotebookAvailable: true,
    });
    expect(storage.get(CONFIG_KEY)).not.toBeUndefined();
    expect(storage.get(BACKUP_KEY)).not.toBeUndefined();
    const config = JSON.parse(storage.get(CONFIG_KEY)!) as { kind: string };
    expect(config.kind).toBe("indexeddb");

    editLocalSheet("alpha", "fallback edit", 3000);
    await sleep(500);
    let adapter = createIndexedDbNotebookAdapter();
    let files = await collectNotebookTreeFiles(adapter);
    const alphaPath = Object.keys(files).find(
      (path) =>
        path.endsWith(".tapy") &&
        !path.startsWith(".tapy/") &&
        files[path].includes("fallback edit")
    );
    expect(alphaPath).toBeDefined();
    expect(files[".tapy/history/alpha.jsonl"]).toBeDefined();

    const exported = await session.exportActiveNotebookZip();
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;
    expect(exported.fileName).toBe("Browser Notebook.zip");
    const parsed = await parseNotebookZip(exported.bytes);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Object.keys(parsed.files).sort()).toEqual(Object.keys(files).sort());

    // Modify the exported tree and re-import it as a browser-stored notebook.
    const changed = { ...parsed.files };
    const notePath = Object.keys(changed).find((path) => path === alphaPath)!;
    changed[notePath] = changed[notePath].replace(
      "fallback edit",
      "imported edit"
    );
    const importBytes = zipSync(
      Object.fromEntries(
        Object.entries(changed).map(([path, content]) => [
          path,
          strToU8(content),
        ])
      )
    );
    const imported = await session.importNotebookZipToBrowser(importBytes);
    expect(imported).toEqual({ ok: true });
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      phase: "active",
      backend: "indexeddb",
    });
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "imported edit"
    );
    const preservedBackup = JSON.parse(storage.get(BACKUP_KEY)!) as {
      workspace: StoredWorkspaceState;
    };
    expect(
      preservedBackup.workspace.sheets.find((sheet) => sheet.id === "alpha")
        ?.content
    ).toBe("1 + 1\n");

    const beforeBad = await collectNotebookTreeFiles(
      createIndexedDbNotebookAdapter()
    );
    const workspaceBeforeBad = JSON.stringify(h.store.state);
    const bad = await session.importNotebookZipToBrowser(
      new Uint8Array([1, 2, 3, 4])
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.error).toMatch(/Import failed/i);
    expect(
      await collectNotebookTreeFiles(createIndexedDbNotebookAdapter())
    ).toEqual(beforeBad);
    expect(JSON.stringify(h.store.state)).toBe(workspaceBeforeBad);
    expect(session.getNotebookSessionSnapshot().phase).toBe("active");

    session.switchToLocalStorage();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      phase: "local",
      backend: null,
    });
    await sleep(20);
    expect(session.getNotebookSessionSnapshot().browserNotebookAvailable).toBe(
      true
    );
    await session.openBrowserNotebook();
    expect(session.getNotebookSessionSnapshot()).toMatchObject({
      phase: "active",
      backend: "indexeddb",
    });
    expect(h.store.state?.sheets.find((s) => s.id === "alpha")?.content).toBe(
      "imported edit"
    );
    adapter = createIndexedDbNotebookAdapter();
    files = await collectNotebookTreeFiles(adapter);
    expect(files[".tapy/notebook.json"]).toBeDefined();
  });
});
