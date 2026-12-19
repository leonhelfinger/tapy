import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getWorkspaceRevision,
  mergeWorkspaceStates,
  nextWorkspaceRevision,
} from "@/hooks/sheets/sheets-merge";
import { parseWorkspaceWithRecovery } from "@/hooks/sheets/sheets-storage";
import {
  STORAGE_KEY_WORKSPACE,
  StoredWorkspaceState,
} from "@/hooks/sheets/sheets-types";
import {
  DEFAULT_FOLDER_ID,
  DEFAULT_FOLDERS,
  SheetDocument,
  SheetFolder,
} from "@/types/sheets";

function sheet(
  id: string,
  content: string,
  updatedAt: number,
  title = id
): SheetDocument {
  return {
    id,
    title,
    content,
    updatedAt,
    folderId: DEFAULT_FOLDER_ID,
    deletedAt: null,
  };
}

function state(
  sheets: ReadonlyArray<SheetDocument>,
  options: {
    readonly activeSheetId?: string | null;
    readonly revision?: number;
    readonly folders?: ReadonlyArray<SheetFolder>;
    readonly tags?: StoredWorkspaceState["tags"];
    readonly openTabSheetIds?: ReadonlyArray<string>;
  } = {}
): StoredWorkspaceState {
  const activeSheetId =
    options.activeSheetId === undefined
      ? (sheets[0]?.id ?? null)
      : options.activeSheetId;
  return {
    sheets,
    folders: options.folders ?? DEFAULT_FOLDERS,
    activeSheetId,
    viewMode: "list",
    openTabSheetIds:
      options.openTabSheetIds ?? [activeSheetId ?? ""].filter(Boolean),
    tags: options.tags ?? [],
    revision: options.revision,
  };
}

const storage = new Map<string, string>();

function installWindow(): void {
  Object.assign(globalThis as unknown as Record<string, unknown>, {
    window: {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
        removeItem: (key: string) => void storage.delete(key),
      },
    },
  });
}

async function bootStore(initial: StoredWorkspaceState) {
  storage.clear();
  storage.set(STORAGE_KEY_WORKSPACE, JSON.stringify(initial));
  installWindow();
  vi.resetModules();
  return import("@/hooks/sheets/sheets-store");
}

afterEach(() => {
  delete (globalThis as unknown as Record<string, unknown>).window;
  storage.clear();
  vi.resetModules();
});

describe("per-sheet workspace merge", () => {
  it("merges a stale local edit with a remote new sheet by stable id", () => {
    const alpha = sheet("alpha", "old", 100);
    const base = state([alpha], { revision: 1 });
    const local = state([{ ...alpha, content: "local edit", updatedAt: 200 }], {
      revision: 1,
    });
    const remote = state(
      [alpha, sheet("remote-new", "from the other tab", 150)],
      { revision: 2 }
    );

    const merged = mergeWorkspaceStates(base, local, remote);

    expect(merged.sheets.map((entry) => entry.id)).toEqual([
      "alpha",
      "remote-new",
    ]);
    expect(merged.sheets.find((entry) => entry.id === "alpha")?.content).toBe(
      "local edit"
    );
    expect(
      merged.sheets.find((entry) => entry.id === "remote-new")?.content
    ).toBe("from the other tab");
  });

  it("keeps a remote edit when the local snapshot did not change that sheet", () => {
    const alpha = sheet("alpha", "old", 100);
    const base = state([alpha], { revision: 1 });
    const local = state([alpha], { revision: 1 });
    const remote = state(
      [{ ...alpha, content: "remote edit", updatedAt: 200 }],
      {
        revision: 2,
      }
    );

    const merged = mergeWorkspaceStates(base, local, remote);
    expect(merged.sheets[0].content).toBe("remote edit");
  });

  it("does not resurrect a sheet deleted locally", () => {
    const alpha = sheet("alpha", "old", 100);
    const beta = sheet("beta", "remove me", 100);
    const base = state([alpha, beta], { revision: 1 });
    const local = state([alpha], { revision: 1 });
    const remote = state([alpha, beta], { revision: 2 });

    const merged = mergeWorkspaceStates(base, local, remote);
    expect(merged.sheets.map((entry) => entry.id)).toEqual(["alpha"]);
  });

  it("lets a newer remote edit survive an older delete tombstone", () => {
    const beta = sheet("beta", "old", 100);
    const base = state([beta], { revision: 1 });
    const local = state([], { activeSheetId: null, revision: 1 });
    const remote = state(
      [{ ...beta, content: "newer remote", updatedAt: 300 }],
      {
        revision: 2,
      }
    );

    const merged = mergeWorkspaceStates(base, local, remote, {
      tombstones: [{ id: "beta", deletedAt: 200 }],
    });
    expect(merged.sheets[0].content).toBe("newer remote");
  });

  it("keeps local folder/tag additions and deletions during a merge", () => {
    const customFolder: SheetFolder = {
      id: "folder-work",
      name: "Work",
      createdAt: 10,
    };
    const remoteFolder: SheetFolder = {
      id: "folder-remote",
      name: "Remote",
      createdAt: 20,
    };
    const base = state([sheet("alpha", "x", 100)], {
      folders: DEFAULT_FOLDERS,
      revision: 1,
    });
    const local = state([sheet("alpha", "x", 100)], {
      folders: [...DEFAULT_FOLDERS, customFolder],
      revision: 1,
    });
    const remote = state([sheet("alpha", "x", 100)], {
      folders: [...DEFAULT_FOLDERS, remoteFolder],
      revision: 2,
    });

    const merged = mergeWorkspaceStates(base, local, remote);
    expect(merged.folders.map((folder) => folder.id)).toEqual(
      expect.arrayContaining([
        DEFAULT_FOLDER_ID,
        "folder-work",
        "folder-remote",
      ])
    );
  });
});

describe("workspace revisions", () => {
  it("increments monotonically and stores the revision", async () => {
    const store = await bootStore(
      state([sheet("alpha", "one", 100)], { revision: 4 })
    );
    expect(getWorkspaceRevision(store.getClientSnapshot())).toBe(4);

    store.updateSingleSheet("alpha", (current) => ({
      ...current,
      content: "two",
      updatedAt: 200,
    }));

    const persisted = JSON.parse(
      storage.get(STORAGE_KEY_WORKSPACE) ?? "{}"
    ) as StoredWorkspaceState;
    expect(persisted.revision).toBe(5);
    expect(persisted.sheets[0].content).toBe("two");
    expect(nextWorkspaceRevision(persisted, persisted)).toBe(6);
  });

  it("merges with a newer remote write before committing and increments again", async () => {
    const alpha = sheet("alpha", "old", 100);
    const store = await bootStore(state([alpha], { revision: 10 }));
    const base = store.getClientSnapshot();

    // A second tab wrote revision 11 while this tab still held revision 10.
    storage.set(
      STORAGE_KEY_WORKSPACE,
      JSON.stringify(
        state([alpha, sheet("remote-new", "remote", 150)], {
          revision: 11,
          activeSheetId: "remote-new",
        })
      )
    );

    store.commitWorkspaceState(
      state([{ ...alpha, content: "local edit", updatedAt: 120 }], {
        revision: 10,
      })
    );

    const persisted = JSON.parse(
      storage.get(STORAGE_KEY_WORKSPACE) ?? "{}"
    ) as StoredWorkspaceState;
    expect(persisted.revision).toBe(12);
    expect(persisted.sheets.map((entry) => entry.id)).toEqual([
      "alpha",
      "remote-new",
    ]);
    expect(
      persisted.sheets.find((entry) => entry.id === "alpha")?.content
    ).toBe("local edit");
    expect(base.activeSheetId).toBe("alpha");
  });

  it("adopts remote entity changes from storage while keeping local UI state", async () => {
    const alpha = sheet("alpha", "old", 100);
    const store = await bootStore(state([alpha], { revision: 1 }));
    expect(store.getClientSnapshot().activeSheetId).toBe("alpha");

    storage.set(
      STORAGE_KEY_WORKSPACE,
      JSON.stringify(
        state(
          [
            { ...alpha, content: "remote edit", updatedAt: 200 },
            sheet("remote", "new", 210),
          ],
          { revision: 2, activeSheetId: "remote" }
        )
      )
    );
    store.syncWorkspaceFromStorage();

    const snapshot = store.getClientSnapshot();
    expect(snapshot.sheets.map((entry) => entry.id)).toEqual([
      "alpha",
      "remote",
    ]);
    expect(snapshot.sheets.find((entry) => entry.id === "alpha")?.content).toBe(
      "remote edit"
    );
    // Ein Sync darf den gerade bearbeiteten Tab nicht auf ein anderes Sheet schalten.
    expect(snapshot.activeSheetId).toBe("alpha");
  });

  it("reads revision from stored JSON and treats legacy states as revision 0", () => {
    const current = parseWorkspaceWithRecovery(
      JSON.stringify(state([sheet("alpha", "x", 100)], { revision: 9 }))
    );
    const legacy = parseWorkspaceWithRecovery(
      JSON.stringify(state([sheet("alpha", "x", 100)]))
    );
    expect(current?.revision).toBe(9);
    expect(legacy?.revision).toBe(0);
  });
});
