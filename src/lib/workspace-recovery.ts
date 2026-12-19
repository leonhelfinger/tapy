import { loadTombstoneRecords } from "@/hooks/sheets/sheets-storage";
import { StoredWorkspaceState } from "@/hooks/sheets/sheets-types";
import { isDesktop, saveFileNative } from "@/lib/desktop/desktop-bridge";
import { RELEASE } from "@/lib/release";

export interface WorkspaceRecoveryPayload {
  readonly kind: "tapy-workspace-recovery";
  readonly schema: 1;
  readonly appVersion: string;
  readonly exportedAt: string;
  readonly workspace: StoredWorkspaceState;
  readonly tombstones: ReadonlyArray<{
    readonly id: string;
    readonly deletedAt: number;
  }>;
}

export function buildWorkspaceRecoveryPayload(
  state: StoredWorkspaceState,
  exportedAt: Date = new Date()
): string {
  const payload: WorkspaceRecoveryPayload = {
    kind: "tapy-workspace-recovery",
    schema: 1,
    appVersion: RELEASE.version,
    exportedAt: exportedAt.toISOString(),
    workspace: state,
    tombstones: loadTombstoneRecords(),
  };
  return JSON.stringify(payload, null, 2);
}

export function buildWorkspaceRecoveryFileName(now: Date = new Date()): string {
  const pad = (value: number): string => String(value).padStart(2, "0");
  return [
    "tapy-recovery",
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    `${pad(now.getHours())}${pad(now.getMinutes())}`,
  ].join("-");
}

/**
 * Persistiert den aktuellen In-Memory-Stand, nicht den (möglicherweise
 * veralteten) localStorage-Stand. Auf dem Desktop läuft das über den nativen
 * Speichern-Dialog, im Browser über einen Blob-Download.
 */
export async function downloadWorkspaceRecovery(
  state: StoredWorkspaceState,
  dialogTitle: string
): Promise<boolean> {
  const content = buildWorkspaceRecoveryPayload(state);
  const fileName = buildWorkspaceRecoveryFileName();

  if (isDesktop()) {
    const path = await saveFileNative({
      title: dialogTitle,
      defaultName: fileName,
      content,
      extension: "json",
    });
    return path !== null;
  }

  const blob = new Blob([content], { type: "application/json" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `${fileName}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Nicht sofort widerrufen: Safari/Firefox können den Download sonst
  // abbrechen, bevor der Browser die Blob-URL gelesen hat.
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return true;
}
