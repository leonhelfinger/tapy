import { describe, expect, it } from "vitest";
import {
  WORKSPACE_BACKUP_KIND,
  WORKSPACE_BACKUP_VERSION,
  createWorkspaceBackup,
  parseWorkspaceBackup,
  serializeWorkspaceBackup,
} from "@/lib/workspace-backup";
import { mergeStoredSettings } from "@/lib/settings-store";
import {
  StoredWorkspaceState,
  TombstoneRecord,
} from "@/hooks/sheets/sheets-types";
import {
  DEFAULT_FOLDER_ID,
  DEFAULT_FOLDERS,
  SheetDocument,
  SheetFolder,
  SheetTag,
} from "@/types/sheets";

function makeSheet(overrides: Partial<SheetDocument> = {}): SheetDocument {
  return {
    id: "alpha",
    title: "Alpha",
    content: "10 + 20",
    updatedAt: 123,
    folderId: "folder-work",
    ...overrides,
  };
}

function makeWorkspace(): StoredWorkspaceState {
  const history = [
    {
      id: "h1",
      timestamp: 100,
      title: "Alpha old",
      content: "1 + 1",
      characterCount: 5,
      wordCount: 3,
      editedBy: "Du",
    },
  ];
  const trash = makeSheet({
    id: "trashy",
    title: "Trashed",
    content: "9 + 9",
    deletedAt: 456,
    history,
  });
  const active = makeSheet({ history: [...history] });
  return {
    sheets: [active, trash],
    folders: [
      ...DEFAULT_FOLDERS.map((folder) => ({ ...folder })),
      {
        id: "folder-work",
        name: "Work",
        createdAt: 5,
        isCollapsed: true,
      } as SheetFolder,
    ],
    tags: [{ id: "tag-tax", name: "Tax", color: "blue" } as SheetTag],
    activeSheetId: "alpha",
    viewMode: "list",
    openTabSheetIds: ["alpha", "trashy"],
    revision: 17,
  };
}

const tombstones: TombstoneRecord[] = [{ id: "gone", deletedAt: 999 }];

describe("Sprint 2 — full workspace backup schema", () => {
  it("round-trips the complete workspace and settings", () => {
    const workspace = makeWorkspace();
    const settings = mergeStoredSettings({ language: "en", decimalPlaces: 3 });
    const backup = createWorkspaceBackup({
      workspace,
      tombstones,
      settings,
      appVersion: "1.0.0",
      exportedAt: "2026-12-19T00:00:00.000Z",
    });

    expect(backup.kind).toBe(WORKSPACE_BACKUP_KIND);
    expect(backup.version).toBe(WORKSPACE_BACKUP_VERSION);

    const parsed = parseWorkspaceBackup(serializeWorkspaceBackup(backup));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.sourceVersion).toBe(1);
    expect(parsed.backup).toEqual(backup);
    expect(parsed.backup.workspace.sheets).toHaveLength(2);
    expect(parsed.backup.workspace.sheets[1].deletedAt).toBe(456);
    expect(parsed.backup.workspace.sheets[0].history?.[0].content).toBe(
      "1 + 1"
    );
    expect(parsed.backup.workspace.folders.map((f) => f.id)).toContain(
      "folder-work"
    );
    expect(parsed.backup.workspace.tags?.[0].name).toBe("Tax");
    expect(parsed.backup.workspace.activeSheetId).toBe("alpha");
    expect(parsed.backup.workspace.openTabSheetIds).toEqual([
      "alpha",
      "trashy",
    ]);
    expect(parsed.backup.workspace.revision).toBe(17);
    expect(parsed.backup.tombstones).toEqual(tombstones);
    expect(parsed.backup.settings.language).toBe("en");
    expect(parsed.backup.settings.decimalPlaces).toBe(3);
  });

  it("migrates the legacy v0 backup shape to a complete v1 workspace", () => {
    const legacy = {
      exportedAt: "2026-11-19T00:00:00.000Z",
      sheets: [
        { id: "old-1", title: "Old sheet", content: "1 + 1", updatedAt: 10 },
        {
          id: "old-2",
          title: "Old favorite",
          content: "2 + 2",
          updatedAt: 20,
          folderId: "unknown-old-folder",
          isFavorite: true,
        },
      ],
      settings: { language: "en", decimalPlaces: 4 },
    };

    const parsed = parseWorkspaceBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.sourceVersion).toBe(0);
    expect(parsed.backup.kind).toBe(WORKSPACE_BACKUP_KIND);
    expect(parsed.backup.workspace.sheets.map((s) => s.id)).toEqual([
      "old-1",
      "old-2",
    ]);
    expect(
      parsed.backup.workspace.sheets.every(
        (s) => s.folderId === DEFAULT_FOLDER_ID
      )
    ).toBe(true);
    expect(parsed.backup.workspace.openTabSheetIds).toEqual(["old-1"]);
    expect(parsed.backup.workspace.activeSheetId).toBe("old-1");
    expect(parsed.backup.workspace.folders.length).toBeGreaterThan(0);
    expect(parsed.backup.tombstones).toEqual([]);
    expect(parsed.backup.settings.language).toBe("en");
    expect(parsed.backup.settings.decimalPlaces).toBe(4);
    expect(parsed.backup.exportedAt).toBe(legacy.exportedAt);
  });

  it("rejects invalid input with explicit error codes and no throw", () => {
    expect(parseWorkspaceBackup("{broken").ok).toBe(false);
    expect(parseWorkspaceBackup("{broken")).toEqual({
      ok: false,
      error: "invalid-json",
    });
    expect(parseWorkspaceBackup(JSON.stringify({}))).toEqual({
      ok: false,
      error: "invalid-schema",
    });
    expect(
      parseWorkspaceBackup(
        JSON.stringify({
          kind: WORKSPACE_BACKUP_KIND,
          version: 99,
          workspace: makeWorkspace(),
          settings: {},
          tombstones: [],
        })
      )
    ).toEqual({ ok: false, error: "unsupported-version" });

    const base = createWorkspaceBackup({
      workspace: makeWorkspace(),
      tombstones,
      settings: mergeStoredSettings({ language: "en" }),
    });
    expect(
      parseWorkspaceBackup(
        JSON.stringify({ ...base, workspace: { sheets: "nope" } })
      )
    ).toEqual({ ok: false, error: "invalid-workspace" });
    expect(
      parseWorkspaceBackup(JSON.stringify({ ...base, settings: null }))
    ).toEqual({ ok: false, error: "invalid-settings" });
    expect(
      parseWorkspaceBackup(JSON.stringify({ ...base, tombstones: [{ id: 1 }] }))
    ).toEqual({ ok: false, error: "invalid-tombstones" });
    expect(
      parseWorkspaceBackup(
        JSON.stringify({
          ...base,
          workspace: { ...base.workspace, sheets: [{ id: 1 }] },
        })
      )
    ).toEqual({ ok: false, error: "invalid-workspace" });
  });
});
