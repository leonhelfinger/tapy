import { describe, expect, it } from "vitest";
import { readRecoveredEditorContent } from "@/lib/editor-recovery";

function storageWith(key: string, value: string): {
  getItem(name: string): string | null;
} {
  return { getItem: (name) => (name === key ? value : null) };
}

describe("editor error-boundary recovery (QA-31)", () => {
  it("recovers the active sheet from the current workspace key", () => {
    const workspace = JSON.stringify({
      activeSheetId: "beta",
      sheets: [
        { id: "alpha", content: "one" },
        { id: "beta", content: "two" },
      ],
    });
    expect(
      readRecoveredEditorContent(
        undefined,
        storageWith("tapy.workspace.v3", workspace)
      )
    ).toBe("two");
  });

  it("keeps the explicit fallback ahead of storage", () => {
    const workspace = JSON.stringify({
      activeSheetId: "alpha",
      sheets: [{ id: "alpha", content: "stored" }],
    });
    expect(
      readRecoveredEditorContent(
        "from-prop",
        storageWith("tapy.workspace.v3", workspace)
      )
    ).toBe("from-prop");
  });

  it("ignores the retired tapy_sheets_storage key", () => {
    const oldWorkspace = JSON.stringify({
      activeSheetId: "alpha",
      sheets: [{ id: "alpha", content: "old" }],
    });
    expect(
      readRecoveredEditorContent(
        undefined,
        storageWith("tapy_sheets_storage", oldWorkspace)
      )
    ).toBe("");
  });

  it("returns empty content for malformed JSON instead of throwing", () => {
    expect(
      readRecoveredEditorContent(
        undefined,
        storageWith("tapy.workspace.v3", "{broken")
      )
    ).toBe("");
  });
});
