import { describe, expect, it } from "vitest";
import {
  checkUsernameAvailability,
  createWebAuthnPasskey,
  disableMfaTotp,
  enrollMfaTotp,
  getClientAuthSnapshot,
  isValidUsernameFormat,
  registerInitiate,
  removePhoneNumber,
  sendPhoneVerificationCode,
  signInWithEmail,
  signInWithGithub,
  signInWithOAuthProvider,
  verifyMfaTotp,
  verifyPhoneCode,
  verifySignupOtp,
} from "@/lib/auth/auth-store";
import {
  buildCsvExport,
  buildMarkdownExport,
} from "@/lib/auth/export-helpers";
import {
  getClientShareSnapshot,
  inviteSheetCollaborator,
  removeSheetCollaborator,
  updateCollaboratorPermission,
  updateSheetLinkSettings,
} from "@/lib/auth/share-store";
import {
  getClientSettingsSnapshot,
  toggleExportFormat,
} from "@/lib/settings-store";
import { EvaluatedLine } from "@/engine";
import { SheetDocument } from "@/types/sheets";

describe("Export helpers", () => {
  const dummySheet: SheetDocument = {
    id: "test-sheet-1",
    title: "Project Budget",
    content: "100 + 50\nTotal * 0.19",
    updatedAt: Date.now(),
  };

  const dummyLines: ReadonlyArray<EvaluatedLine> = [
    {
      lineIndex: 0,
      rawText: "100 + 50",
      calculationResult: {
        status: "Success",
        computedValue: 150,
        formattedResultString: "150",
      },
    },
    {
      lineIndex: 1,
      rawText: "Total * 0.19",
      calculationResult: {
        status: "Success",
        computedValue: 28.5,
        formattedResultString: "28.50",
      },
    },
  ];

  it("builds clean markdown export with headings and formatted values", () => {
    const md = buildMarkdownExport(dummySheet, dummyLines, "178.50");
    expect(md).toContain("# Project Budget");
    expect(md).toContain("100 + 50  =>  **150**");
    expect(md).toContain("Total: 178.50");
  });

  it("builds valid CSV export rows", () => {
    const csv = buildCsvExport(dummyLines, "178.50");
    expect(csv).toContain("Line,Expression,Result");
    expect(csv).toContain('0,"100 + 50","150"');
    expect(csv).toContain('Total,"Total","178.50"');
  });
});

describe("Share store operations", () => {
  it("invites, updates, and removes a collaborator", () => {
    inviteSheetCollaborator({
      sheetId: "sheet-abc",
      identifier: "colleague@gettapy.com",
      role: "comment",
    });

    const collaborators = getClientShareSnapshot().collaborators;
    const added = collaborators.find((c) => c.email === "colleague@gettapy.com");
    expect(added).toBeDefined();
    expect(added?.role).toBe("comment");

    if (added) {
      updateCollaboratorPermission(added.id, "edit");
      const updated = getClientShareSnapshot().collaborators.find((c) => c.id === added.id);
      expect(updated?.role).toBe("edit");

      removeSheetCollaborator(added.id);
      const afterRemoval = getClientShareSnapshot().collaborators.find((c) => c.id === added.id);
      expect(afterRemoval).toBeUndefined();
    }
  });

  it("updates link access settings", () => {
    updateSheetLinkSettings("sheet-abc", {
      accessScope: "anyone",
      linkRole: "view",
    });
    const state = getClientShareSnapshot();
    expect(state.linkSettingsBySheet["sheet-abc"]?.accessScope).toBe("anyone");
    expect(state.linkSettingsBySheet["sheet-abc"]?.linkRole).toBe("view");
  });
});

describe("Auth funnel and security operations", () => {
  it("validates username format and reserved names", async () => {
    expect(isValidUsernameFormat("leon")).toBe(true);
    expect(isValidUsernameFormat("leon_123")).toBe(true);
    expect(isValidUsernameFormat("ab")).toBe(false); // too short
    expect(isValidUsernameFormat("Invalid Spaces")).toBe(false);

    expect(await checkUsernameAvailability("admin")).toBe(false);
    expect(await checkUsernameAvailability("support")).toBe(false);
    expect(await checkUsernameAvailability("custom_cool_user")).toBe(true);
  });

  it("fails closed for production auth when Supabase is not configured", async () => {
    const uniqueEmail = `test_${Date.now().toString(36)}@gettapy.com`;
    const uniqueUsername = `anna_${Date.now().toString(36)}`;
    const initRes = await registerInitiate({
      name: "Anna Test",
      username: uniqueUsername,
      email: uniqueEmail,
      password: "SecurePassword123!",
    });
    expect(initRes).toEqual({ ok: false, error: "auth-unavailable" });

    await expect(verifySignupOtp(uniqueEmail, "123456")).resolves.toEqual({
      ok: false,
      error: "auth-unavailable",
    });
    await expect(
      signInWithEmail(uniqueEmail, "SecurePassword123!")
    ).resolves.toEqual({ ok: false, error: "auth-unavailable" });
    expect(getClientAuthSnapshot()).toBeNull();
  });

  it("supports OAuth sign in with GitHub", async () => {
    const res = await signInWithOAuthProvider("github");
    expect(res.ok).toBe(false);

    const directRes = await signInWithGithub();
    expect(directRes.ok).toBe(false);
  });

  it("does not fabricate a passkey when no relying party is configured", async () => {
    const pkRes = await createWebAuthnPasskey("Test Touch ID");
    expect(pkRes).toEqual({ ok: false, error: "passkeys-unavailable" });
  });

  it("does not fake 2FA TOTP enrollment or verification", async () => {
    const totp = await enrollMfaTotp();
    expect(totp).toEqual({ ok: false, error: "auth-unavailable" });

    const invalid = await verifyMfaTotp("123");
    expect(invalid.ok).toBe(false);

    await expect(verifyMfaTotp("123456")).resolves.toEqual({
      ok: false,
      error: "auth-unavailable",
    });
    await expect(disableMfaTotp()).resolves.toEqual({
      ok: false,
      error: "auth-unavailable",
    });
  });

  it("does not fake phone verification success", async () => {
    const sendRes = await sendPhoneVerificationCode("+491701234567");
    expect(sendRes).toEqual({ ok: false, error: "auth-unavailable" });

    const verifyRes = await verifyPhoneCode("+491701234567", "123456");
    expect(verifyRes).toEqual({ ok: false, error: "auth-unavailable" });

    removePhoneNumber();
  });
});

describe("Settings store export formats", () => {
  it("toggles export formats", () => {
    const initial = getClientSettingsSnapshot().preferredExportFormats;
    expect(initial).toContain("md");
    toggleExportFormat("md");
    expect(getClientSettingsSnapshot().preferredExportFormats).not.toContain("md");
    toggleExportFormat("md");
    expect(getClientSettingsSnapshot().preferredExportFormats).toContain("md");
  });
});
