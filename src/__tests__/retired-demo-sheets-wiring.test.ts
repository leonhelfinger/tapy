import { afterEach, describe, expect, it, vi } from "vitest";
import type { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import type { SheetDocument } from "@/types/sheets";
import { DEFAULT_FOLDERS, DEFAULT_FOLDER_ID } from "@/types/sheets";

const STORAGE_KEY = "tapy.workspace.v3";

function makeSheet(id: string, content = ""): SheetDocument {
  return {
    id,
    title: "Sheet",
    folderId: DEFAULT_FOLDER_ID,
    content,
    updatedAt: 1,
    deletedAt: null,
  };
}

function makeState(
  sheets: ReadonlyArray<SheetDocument>,
  activeSheetId: string
): StoredWorkspaceState {
  return {
    sheets,
    folders: DEFAULT_FOLDERS,
    activeSheetId,
    viewMode: "list",
    openTabSheetIds: [activeSheetId],
  };
}

function installLocalStorage(initial: string): void {
  const store = new Map<string, string>([[STORAGE_KEY, initial]]);
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.assign(globalThis as unknown as Record<string, unknown>, {
    window: { localStorage: storage },
  });
}

afterEach(() => {
  delete (globalThis as unknown as Record<string, unknown>).window;
  vi.resetModules();
});

describe("workspace loading", () => {
  it("prunes retired demo sheets from an existing stored workspace", async () => {
    const keptSheet = makeSheet("2f7c9b16-3d1e-4a5f-8c2b-9e0d1a4b6c7d", "mwst");
    installLocalStorage(
      JSON.stringify(
        makeState(
          [makeSheet("sheet-budget-1", "Warmmiete: 850"), keptSheet],
          "sheet-budget-1"
        )
      )
    );
    vi.resetModules();

    const { getClientSnapshot } = await import("@/hooks/sheets/sheets-store");
    const snapshot = getClientSnapshot();

    expect(snapshot.sheets.map((sheet) => sheet.id)).toEqual([keptSheet.id]);
    expect(snapshot.activeSheetId).toBe(keptSheet.id);
  });
});
