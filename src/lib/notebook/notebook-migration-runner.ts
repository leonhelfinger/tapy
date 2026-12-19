import type {
  StoredWorkspaceState,
  TombstoneRecord,
} from "@/hooks/sheets/sheets-types";
import type { TapySettings } from "@/lib/settings-store";
import {
  NotebookRepository,
  type NotebookAdapter,
} from "@/lib/notebook/notebook-adapter";
import {
  migrateWorkspaceToNotebook,
  type NotebookMigrationResult,
} from "@/lib/notebook/notebook-migration";
import {
  NOTEBOOK_MANIFEST_PATH,
  NOTEBOOK_TOMBSTONES_PATH,
} from "@/lib/notebook/notebook-manifest";

export interface RunNotebookMigrationOptions {
  readonly adapter: NotebookAdapter;
  readonly workspace: StoredWorkspaceState;
  readonly settings?: TapySettings;
  readonly tombstones?: ReadonlyArray<TombstoneRecord>;
  readonly notebookName?: string;
  readonly notebookId?: string;
  readonly now?: number;
}

export interface NotebookMigrationSummary {
  readonly fileCount: number;
  readonly noteCount: number;
  readonly activeCount: number;
  readonly trashedCount: number;
  readonly historyFileCount: number;
  readonly tombstoneCount: number;
}

export type RunNotebookMigrationResult =
  | {
      readonly ok: true;
      readonly summary: NotebookMigrationSummary;
      readonly migration: NotebookMigrationResult;
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly writtenPaths: ReadonlyArray<string>;
      readonly cleanupFailed: boolean;
    };

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function nonNotebookRootEntries(
  entries: ReadonlyArray<{ name: string; kind: string }>
): ReadonlyArray<{ name: string; kind: string }> {
  return entries.filter(
    (entry) =>
      entry.name !== ".DS_Store" &&
      entry.name !== ".tapy" &&
      entry.name !== ".Spotlight-V100" &&
      entry.name !== ".fseventsd" &&
      entry.name !== ".Trashes"
  );
}

/**
 * Runs the one-time workspace migration into a chosen folder:
 * writes the full Phase 1 tree, reads it back through a fresh repository and
 * verifies all sheet/tombstone counts before reporting success. Any failure
 * removes the files written by this attempt and leaves localStorage alone.
 */
export async function runNotebookMigration(
  options: RunNotebookMigrationOptions
): Promise<RunNotebookMigrationResult> {
  const { adapter, workspace } = options;
  const writtenPaths: string[] = [];
  try {
    if (await adapter.exists(NOTEBOOK_MANIFEST_PATH)) {
      return {
        ok: false,
        error: "This folder already contains a Notebook.",
        writtenPaths: [],
        cleanupFailed: false,
      };
    }
    const rootEntries = await adapter.listDir("");
    const unexpectedRoot = nonNotebookRootEntries(rootEntries);
    if (unexpectedRoot.length > 0) {
      return {
        ok: false,
        error: "Choose an empty folder for a new Notebook.",
        writtenPaths: [],
        cleanupFailed: false,
      };
    }
    if ((await adapter.listDir(".tapy")).length > 0) {
      return {
        ok: false,
        error: "This folder already has Notebook metadata.",
        writtenPaths: [],
        cleanupFailed: false,
      };
    }

    const migration = migrateWorkspaceToNotebook(
      {
        workspace,
        tombstones: options.tombstones ?? [],
        ...(options.settings !== undefined
          ? { settings: options.settings }
          : {}),
      },
      {
        notebookName: options.notebookName,
        notebookId: options.notebookId,
        now: options.now,
      }
    );

    for (const [path, content] of Object.entries(migration.files)) {
      await adapter.writeFileAtomic(path, content);
      writtenPaths.push(path);
    }

    for (const path of Object.keys(migration.files)) {
      if (!(await adapter.exists(path))) {
        throw new Error(`Verification failed: missing written file ${path}`);
      }
    }

    const repository = new NotebookRepository(adapter, {
      now: options.now !== undefined ? () => options.now as number : undefined,
      deviceId: "migration",
    });
    const loaded = await repository.loadNotebook();
    if (!loaded.ok) {
      throw new Error(
        `Verification failed: notebook could not be reloaded (${loaded.error.message})`
      );
    }
    if (loaded.notebook.issues.length > 0) {
      throw new Error(
        `Verification failed: ${loaded.notebook.issues.length} unreadable file(s)`
      );
    }
    const expectedActive = workspace.sheets.filter(
      (sheet) => typeof sheet.deletedAt !== "number"
    );
    const expectedTrashed = workspace.sheets.filter(
      (sheet) => typeof sheet.deletedAt === "number"
    );
    const activeNotes = loaded.notebook.notes.filter((note) => !note.trashed);
    const trashedNotes = loaded.notebook.trashedNotes;
    if (
      activeNotes.length !== expectedActive.length ||
      trashedNotes.length !== expectedTrashed.length ||
      activeNotes.length + trashedNotes.length !== workspace.sheets.length
    ) {
      throw new Error(
        `Verification failed: expected ${workspace.sheets.length} notes but read ${activeNotes.length + trashedNotes.length}`
      );
    }
    const expectedIds = new Set(workspace.sheets.map((sheet) => sheet.id));
    const writtenIds = new Set(
      [...activeNotes, ...trashedNotes].map((note) => note.id)
    );
    if (
      expectedIds.size !== writtenIds.size ||
      [...expectedIds].some((id) => !writtenIds.has(id))
    ) {
      throw new Error(
        "Verification failed: sheet ids do not match the workspace"
      );
    }
    if (
      (options.tombstones?.length ?? 0) !== loaded.notebook.tombstones.length
    ) {
      throw new Error(
        `Verification failed: expected ${options.tombstones?.length ?? 0} tombstones but read ${loaded.notebook.tombstones.length}`
      );
    }
    if (loaded.notebook.manifest.id !== migration.manifest.id) {
      throw new Error("Verification failed: manifest id mismatch");
    }

    const historyFileCount = Object.keys(migration.files).filter((path) =>
      path.startsWith(".tapy/history/")
    ).length;
    const summary: NotebookMigrationSummary = {
      fileCount: writtenPaths.length,
      noteCount: workspace.sheets.length,
      activeCount: expectedActive.length,
      trashedCount: expectedTrashed.length,
      historyFileCount,
      tombstoneCount: loaded.notebook.tombstones.length,
    };
    return { ok: true, summary, migration };
  } catch (error) {
    let cleanupFailed = false;
    for (const path of [...writtenPaths].reverse()) {
      try {
        await adapter.deleteFile(path);
      } catch {
        cleanupFailed = true;
      }
    }
    // Best-effort removal of an empty metadata dirs is adapter-dependent; we
    // leave no files from this failed attempt behind.
    void NOTEBOOK_TOMBSTONES_PATH;
    return {
      ok: false,
      error: errorMessage(error),
      writtenPaths,
      cleanupFailed,
    };
  }
}

/**
 * Convenience for creating an empty notebook (empty workspace run). Uses the
 * same verified, rollback-safe migration path.
 */
export async function createEmptyNotebook(
  options: Omit<RunNotebookMigrationOptions, "workspace" | "tombstones">
): Promise<RunNotebookMigrationResult> {
  const empty: StoredWorkspaceState = {
    sheets: [],
    folders: [],
    activeSheetId: null,
    viewMode: "list",
    openTabSheetIds: [],
    tags: [],
    revision: 0,
  };
  return runNotebookMigration({ ...options, workspace: empty, tombstones: [] });
}
