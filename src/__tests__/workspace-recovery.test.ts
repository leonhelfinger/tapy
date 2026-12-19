import { afterEach, describe, expect, it, vi } from "vitest";
import { parseWorkspaceWithDiagnostics } from "@/hooks/sheets/sheets-storage";
import { STORAGE_KEY_WORKSPACE } from "@/hooks/sheets/sheets-types";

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

afterEach(() => {
  delete (globalThis as unknown as Record<string, unknown>).window;
  storage.clear();
  vi.restoreAllMocks();
});

describe("corrupt workspace load diagnostics", () => {
  it("reports malformed JSON, keeps the raw payload and creates a backup key", () => {
    installWindow();
    storage.set(STORAGE_KEY_WORKSPACE, '{"sheets": [{"id":"s1","title":');
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const raw = storage.get(STORAGE_KEY_WORKSPACE) as string;

    const result = parseWorkspaceWithDiagnostics(raw);

    expect(result.state).toBeNull();
    expect(result.issue?.reason).toBe("invalid-json");
    expect(result.issue?.raw).toBe(raw);
    expect(result.issue?.backupKey).toMatch(
      /^tapy\.workspace\.corrupted-backup-/
    );
    expect(storage.get(result.issue?.backupKey as string)).toBe(raw);
    expect(storage.get(STORAGE_KEY_WORKSPACE)).toBe(raw);
  });

  it("reports invalid schema and keeps the data untouched", () => {
    installWindow();
    const raw = JSON.stringify({ sheets: "not-an-array", activeSheetId: null });
    storage.set(STORAGE_KEY_WORKSPACE, raw);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const result = parseWorkspaceWithDiagnostics(raw);

    expect(result.state).toBeNull();
    expect(result.issue?.reason).toBe("invalid-schema");
    expect(result.issue?.raw).toBe(raw);
    expect(storage.get(result.issue?.backupKey as string)).toBe(raw);
    expect(storage.get(STORAGE_KEY_WORKSPACE)).toBe(raw);
  });

  it("still returns a valid workspace without an issue", () => {
    installWindow();
    const raw = JSON.stringify({
      sheets: [{ id: "alpha", title: "Alpha", content: "1 + 1", updatedAt: 1 }],
      folders: [{ id: "folder-general", name: "Allgemein", createdAt: 0 }],
      activeSheetId: "alpha",
      viewMode: "list",
      openTabSheetIds: ["alpha"],
      tags: [],
      revision: 3,
    });

    const result = parseWorkspaceWithDiagnostics(raw);
    expect(result.issue).toBeNull();
    expect(result.state?.sheets[0].id).toBe("alpha");
    expect(result.state?.revision).toBe(3);
  });
});
