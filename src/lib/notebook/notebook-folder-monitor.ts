import {
  NotebookRepository,
  type LoadedNotebook,
} from "@/lib/notebook/notebook-adapter";

/* --------------------------------------------------------------------------
 * External-change detection: window focus + lightweight polling
 * ------------------------------------------------------------------------ */

export interface NotebookFolderMonitorResult {
  readonly status: "ok" | "unavailable" | "error";
  readonly changed: boolean;
  readonly retryable: boolean;
  readonly code?: string;
  readonly message?: string;
  readonly notebook?: LoadedNotebook;
}

export interface NotebookFolderMonitorOptions {
  readonly intervalMs?: number;
  readonly onResult?: (result: NotebookFolderMonitorResult) => void;
}

function notebookSignature(notebook: LoadedNotebook): string {
  return JSON.stringify({
    notes: notebook.notes.map((note) => ({
      id: note.id,
      title: note.title,
      body: note.body,
      updatedAt: note.updatedAt,
      folder: note.folder,
      tags: note.tags,
      pinned: note.pinned,
      trashed: note.trashed,
    })),
    trashed: notebook.trashedNotes.map((note) => ({
      id: note.id,
      title: note.title,
      body: note.body,
      updatedAt: note.updatedAt,
    })),
    tombstones: notebook.tombstones,
    conflicts: notebook.conflicts.map((conflict) => conflict.path),
  });
}

/**
 * Polls the notebook folder on window focus, visibility change and a light
 * interval. A successful load replaces the cached snapshot; an iCloud
 * unavailable/error result leaves the previous snapshot intact and is
 * reported as retryable instead of being interpreted as a deletion.
 */
export class NotebookFolderMonitor {
  private readonly repository: NotebookRepository;
  private readonly intervalMs: number;
  private readonly onResult:
    ((result: NotebookFolderMonitorResult) => void) | null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listening = false;
  private signature: string | null = null;
  private inFlight: Promise<NotebookFolderMonitorResult> | null = null;

  constructor(
    repository: NotebookRepository,
    options: NotebookFolderMonitorOptions = {}
  ) {
    this.repository = repository;
    this.intervalMs = options.intervalMs ?? 15_000;
    this.onResult = options.onResult ?? null;
  }

  private readonly handleFocus = (): void => {
    void this.poll();
  };

  private readonly handleVisibility = (): void => {
    if (
      typeof document === "undefined" ||
      document.visibilityState === "visible"
    ) {
      void this.poll();
    }
  };

  /** Establishes the comparison baseline for the first poll (e.g. at activation). */
  seed(notebook: LoadedNotebook): void {
    this.signature = notebookSignature(notebook);
  }

  start(): void {
    if (this.listening) return;
    this.listening = true;
    if (typeof window !== "undefined") {
      window.addEventListener("focus", this.handleFocus);
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.handleVisibility);
    }
    this.timer = setInterval(() => {
      void this.poll();
    }, this.intervalMs);
  }

  stop(): void {
    if (!this.listening) return;
    this.listening = false;
    if (typeof window !== "undefined") {
      window.removeEventListener("focus", this.handleFocus);
    }
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.handleVisibility);
    }
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async poll(): Promise<NotebookFolderMonitorResult> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.doPoll().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private emit(
    result: NotebookFolderMonitorResult
  ): NotebookFolderMonitorResult {
    this.onResult?.(result);
    return result;
  }

  private async doPoll(): Promise<NotebookFolderMonitorResult> {
    const loaded = await this.repository.loadNotebook();
    if (!loaded.ok) {
      const retryable = loaded.error.code === "unavailable";
      return this.emit({
        status: retryable ? "unavailable" : "error",
        changed: false,
        retryable,
        code: loaded.error.code,
        message: loaded.error.message,
      });
    }
    const signature = notebookSignature(loaded.notebook);
    const changed = this.signature !== null && signature !== this.signature;
    this.signature = signature;
    return this.emit({
      status: "ok",
      changed,
      retryable: false,
      notebook: loaded.notebook,
    });
  }
}
