import { STORAGE_KEY_WORKSPACE } from "@/hooks/sheets/sheets-types";

export interface RecoveryStorageReader {
  getItem(key: string): string | null;
}

/**
 * Last-resort text recovery used by the editor error boundary when its normal
 * fallback prop is empty. Reads the current workspace storage key (not the
 * retired `tapy_sheets_storage` key) and returns the active sheet's content.
 * A malformed or missing workspace yields an empty string instead of throwing.
 */
export function readRecoveredEditorContent(
  fallbackContent: string | undefined,
  storage?: RecoveryStorageReader | null
): string {
  if (fallbackContent) return fallbackContent;
  const reader =
    storage ??
    (typeof window !== "undefined" ? window.localStorage : null);
  if (!reader) return "";

  try {
    const raw = reader.getItem(STORAGE_KEY_WORKSPACE);
    if (!raw) return "";
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return "";
    const state = parsed as {
      readonly activeSheetId?: unknown;
      readonly sheets?: unknown;
    };
    if (!Array.isArray(state.sheets)) return "";
    const sheets = state.sheets.filter(
      (entry): entry is { readonly id?: unknown; readonly content?: unknown } =>
        typeof entry === "object" && entry !== null
    );
    const active =
      sheets.find((sheet) => sheet.id === state.activeSheetId) ?? sheets[0];
    return typeof active?.content === "string" ? active.content : "";
  } catch (error) {
    console.warn(
      "[Tapy ErrorBoundary] Could not read localStorage snapshot:",
      error
    );
    return "";
  }
}
