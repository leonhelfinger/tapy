import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  mergeRemoteSheetsWithLocal,
  migrateGuestSheetsToUser,
} from "@/hooks/sheets/sheets-cloud-sync";
import {
  loadTombstones,
  parseWorkspaceWithRecovery,
  persistWorkspaceState,
  recordTombstone,
} from "@/hooks/sheets/sheets-storage";
import {
  STORAGE_KEY_WORKSPACE,
  StoredWorkspaceState,
} from "@/hooks/sheets/sheets-types";
import { createInitialSheets } from "@/lib/sheet-utils";
import { DEFAULT_FOLDER_ID, SheetDocument } from "@/types/sheets";

class MockLocalStorage {
  private store = new Map<string, string>();
  public shouldFailQuota = false;
  public failStage1Quota = false;

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.shouldFailQuota) {
      if (this.failStage1Quota) {
        throw new DOMException("QuotaExceededError", "QuotaExceededError");
      }
      // Fail only if value contains history entries with length > 0
      const parsed = JSON.parse(value);
      const hasHistory = parsed.sheets?.some(
        (s: SheetDocument) => (s.history?.length ?? 0) > 0
      );
      if (hasHistory) {
        throw new DOMException("QuotaExceededError", "QuotaExceededError");
      }
    }
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  getAllKeys(): string[] {
    return Array.from(this.store.keys());
  }
}

describe("Audit 3: Storage & Local-First Resilienz", () => {
  let mockStorage: MockLocalStorage;

  beforeEach(() => {
    mockStorage = new MockLocalStorage();
    (globalThis as unknown as { window?: { localStorage?: MockLocalStorage } }).window = {
      localStorage: mockStorage,
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it("handles quota exceeded by iteratively pruning sheet history", () => {
    mockStorage.shouldFailQuota = true;

    const testState: StoredWorkspaceState = {
      sheets: [
        {
          id: "sheet-1",
          title: "Large Sheet",
          content: "1 + 1",
          updatedAt: 1000,
          history: [
            {
              id: "h1",
              timestamp: 100,
              title: "v1",
              content: "1",
              characterCount: 1,
              wordCount: 1,
            },
            {
              id: "h2",
              timestamp: 200,
              title: "v2",
              content: "1 +",
              characterCount: 3,
              wordCount: 2,
            },
            {
              id: "h3",
              timestamp: 300,
              title: "v3",
              content: "1 + 1",
              characterCount: 5,
              wordCount: 3,
            },
            {
              id: "h4",
              timestamp: 400,
              title: "v4",
              content: "1 + 1",
              characterCount: 5,
              wordCount: 3,
            },
          ],
        },
      ],
      folders: [{ id: DEFAULT_FOLDER_ID, name: "General", createdAt: 0 }],
      activeSheetId: "sheet-1",
      viewMode: "list",
      openTabSheetIds: ["sheet-1"],
    };

    const res = persistWorkspaceState(STORAGE_KEY_WORKSPACE, testState);
    expect(res.success).toBe(true);
    expect(res.prunedState).toBeDefined();
    expect(res.prunedState?.sheets[0].history?.length).toBe(0);
  });

  it("recovers from corrupt JSON and creates an emergency backup", () => {
    const corruptJson = '{"sheets": [{"id": "s1", "title":'; // syntax error
    const recovered = parseWorkspaceWithRecovery(corruptJson);
    expect(recovered).toBeNull();

    const keys = mockStorage.getAllKeys();
    const backupKey = keys.find((k) => k.startsWith("tapy.workspace.corrupted-backup-"));
    expect(backupKey).toBeDefined();
    if (backupKey) {
      expect(mockStorage.getItem(backupKey)).toBe(corruptJson);
    }
  });

  it("parses valid workspace json successfully", () => {
    const validState: StoredWorkspaceState = {
      sheets: [
        {
          id: "sheet-100",
          title: "Budget",
          content: "100 + 200",
          updatedAt: 12345,
        },
      ],
      folders: [{ id: DEFAULT_FOLDER_ID, name: "General", createdAt: 0 }],
      activeSheetId: "sheet-100",
      viewMode: "list",
      openTabSheetIds: ["sheet-100"],
    };

    const parsed = parseWorkspaceWithRecovery(JSON.stringify(validState));
    expect(parsed).not.toBeNull();
    expect(parsed?.sheets.length).toBe(1);
    expect(parsed?.sheets[0].id).toBe("sheet-100");
  });

  it("records and loads tombstones", () => {
    recordTombstone("sheet-deleted-99");
    const tombstones = loadTombstones();
    expect(tombstones.has("sheet-deleted-99")).toBe(true);
  });
});

describe("Audit 3: Cloud-Sync & LWW Conflict Resolution", () => {
  it("merges remote updates while preserving local client-only metadata", () => {
    const localSheet: SheetDocument = {
      id: "uuid-sheet-1",
      title: "Local Title",
      content: "Local Old Content",
      updatedAt: 1000,
      isFavorite: true,
      isLocked: true,
      history: [
        {
          id: "hist-1",
          timestamp: 900,
          title: "Old",
          content: "Old",
          characterCount: 3,
          wordCount: 1,
        },
      ],
    };

    const remoteSheet: SheetDocument = {
      id: "uuid-sheet-1",
      title: "Remote Newer Title",
      content: "Remote Newer Content",
      updatedAt: 2000, // Newer!
    };

    const { mergedSheets, hasChanges } = mergeRemoteSheetsWithLocal(
      [localSheet],
      [remoteSheet]
    );

    expect(hasChanges).toBe(true);
    expect(mergedSheets.length).toBe(1);
    const merged = mergedSheets[0];
    expect(merged.title).toBe("Remote Newer Title");
    expect(merged.content).toBe("Remote Newer Content");
    expect(merged.updatedAt).toBe(2000);
    // Preserved local metadata:
    expect(merged.isFavorite).toBe(true);
    expect(merged.isLocked).toBe(true);
    expect(merged.history?.length).toBe(1);
  });

  it("does not resurrect sheets that exist in tombstones", () => {
    const remoteSheet: SheetDocument = {
      id: "uuid-deleted-sheet",
      title: "Zombie Sheet",
      content: "Should not appear",
      updatedAt: 5000,
    };

    const tombstones = new Set(["uuid-deleted-sheet"]);
    const { mergedSheets } = mergeRemoteSheetsWithLocal([], [remoteSheet], tombstones);
    expect(mergedSheets.length).toBe(0);
  });

  it("retains local changes when local is newer or equal to remote", () => {
    const localSheet: SheetDocument = {
      id: "uuid-1",
      title: "Local Newer",
      content: "500",
      updatedAt: 3000,
    };

    const remoteSheet: SheetDocument = {
      id: "uuid-1",
      title: "Remote Older",
      content: "400",
      updatedAt: 2000,
    };

    const { mergedSheets, hasChanges } = mergeRemoteSheetsWithLocal(
      [localSheet],
      [remoteSheet]
    );

    expect(hasChanges).toBe(false);
    expect(mergedSheets[0].content).toBe("500");
  });
});

describe("Audit 3: Guest-to-User Account Migration", () => {
  it("discards unmodified default templates when user already has cloud sheets", () => {
    const guestState: StoredWorkspaceState = {
      sheets: [
        createInitialSheets()[0], // Unmodified default: empty, no user data
        {
          id: "sheet-user-custom",
          title: "My Custom Work",
          content: "10 * 20",
          updatedAt: 9999,
        },
      ],
      folders: [{ id: DEFAULT_FOLDER_ID, name: "General", createdAt: 0 }],
      activeSheetId: "sheet-user-custom",
      viewMode: "list",
      openTabSheetIds: ["sheet-user-custom"],
    };

    const existingRemoteIds = new Set(["uuid-existing-remote-1"]);
    const { nextState, idMapping } = migrateGuestSheetsToUser(
      guestState,
      "a0000000-0000-0000-0000-000000000001",
      existingRemoteIds
    );

    // Unmodified default sheet must be discarded to prevent overwriting cloud data!
    expect(nextState.sheets.length).toBe(1);
    expect(nextState.sheets[0].title).toBe("My Custom Work");
    expect(nextState.sheets[0].userId).toBe("a0000000-0000-0000-0000-000000000001");
    expect(nextState.sheets[0].updatedAt).toBe(9999); // Preserved original timestamp!
    expect(idMapping.has("sheet-user-custom")).toBe(true);
  });
});
