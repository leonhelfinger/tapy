import { getSupabaseClient } from "@/lib/supabase";
import { AuthActionResult, RegisteredPasskey } from "./auth-types";
import {
  commitAuthUser,
  getClientAuthSnapshot,
  syncProfileFromSupabase,
} from "./auth-state";

export type MfaEnrollmentResult =
  | { readonly ok: true; readonly secret: string; readonly qrCodeUri: string }
  | { readonly ok: false; readonly error: string };

/**
 * Passkeys need a server-issued WebAuthn challenge and verification. Tapy
 * does not have a relying party for that yet, so this fails closed instead of
 * recording a locally invented credential.
 */
export async function createWebAuthnPasskey(label?: string): Promise<{
  readonly ok: boolean;
  readonly passkey?: RegisteredPasskey;
  readonly error?: string;
}> {
  void label;
  return { ok: false, error: "passkeys-unavailable" };
}

export function removeWebAuthnPasskey(passkeyId: string): void {
  const cachedAuthUser = getClientAuthSnapshot();
  if (!cachedAuthUser) return;
  const filtered = (cachedAuthUser.passkeys ?? []).filter(
    (passkey) => passkey.id !== passkeyId
  );
  commitAuthUser({ ...cachedAuthUser, passkeys: filtered });
}

export async function enrollMfaTotp(): Promise<MfaEnrollmentResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "auth-unavailable" };

  const { data, error } = await client.auth.mfa.enroll({ factorType: "totp" });
  if (error || !data?.totp) {
    return { ok: false, error: error?.message ?? "mfa-enroll-failed" };
  }
  return { ok: true, secret: data.totp.secret, qrCodeUri: data.totp.qr_code };
}

export async function verifyMfaTotp(code: string): Promise<AuthActionResult> {
  const cleaned = code.trim().replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleaned)) {
    return { ok: false, error: "invalid-totp-code" };
  }

  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "auth-unavailable" };

  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError) return { ok: false, error: listError.message };
  const factor = factors.totp[0];
  if (!factor) return { ok: false, error: "mfa-not-enrolled" };

  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({
    factorId: factor.id,
  });
  if (challengeError) return { ok: false, error: challengeError.message };

  const { error: verifyError } = await client.auth.mfa.verify({
    factorId: factor.id,
    challengeId: challenge.id,
    code: cleaned,
  });
  if (verifyError) return { ok: false, error: verifyError.message };

  const cachedAuthUser = getClientAuthSnapshot();
  if (cachedAuthUser) {
    commitAuthUser({ ...cachedAuthUser, totpEnabled: true });
  }
  return { ok: true };
}

export async function disableMfaTotp(): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "auth-unavailable" };

  const { data: factors, error: listError } = await client.auth.mfa.listFactors();
  if (listError) return { ok: false, error: listError.message };
  const factor = factors.totp[0];
  if (!factor) return { ok: false, error: "mfa-not-enrolled" };

  const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
  if (error) return { ok: false, error: error.message };

  const cachedAuthUser = getClientAuthSnapshot();
  if (cachedAuthUser) {
    commitAuthUser({ ...cachedAuthUser, totpEnabled: false });
  }
  return { ok: true };
}

export async function sendPhoneVerificationCode(
  phoneNumber: string
): Promise<AuthActionResult> {
  const cleaned = phoneNumber.trim();
  if (cleaned.length < 8) return { ok: false, error: "invalid-phone" };

  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "auth-unavailable" };

  const { error } = await client.auth.signInWithOtp({ phone: cleaned });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function verifyPhoneCode(
  phoneNumber: string,
  code: string
): Promise<AuthActionResult> {
  const cleanedCode = code.trim().replace(/\s+/g, "");
  if (!/^\d{6}$/.test(cleanedCode)) {
    return { ok: false, error: "invalid-code" };
  }

  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "auth-unavailable" };

  const phone = phoneNumber.trim();
  const { data, error } = await client.auth.verifyOtp({
    phone,
    token: cleanedCode,
    type: "sms",
  });
  if (error || !data.user) {
    return { ok: false, error: error?.message || "invalid-code" };
  }

  const metadata = data.user.user_metadata ?? {};
  await syncProfileFromSupabase(
    data.user.id,
    data.user.email ?? "",
    (metadata.display_name as string) || (metadata.full_name as string),
    metadata.username as string,
    "email"
  );
  const cachedAuthUser = getClientAuthSnapshot();
  if (cachedAuthUser) {
    commitAuthUser({
      ...cachedAuthUser,
      phone: data.user.phone ?? phone,
      phoneVerified: true,
    });
  }
  return { ok: true };
}

export function removePhoneNumber(): void {
  const cachedAuthUser = getClientAuthSnapshot();
  if (!cachedAuthUser) return;
  commitAuthUser({
    ...cachedAuthUser,
    phone: undefined,
    phoneVerified: false,
  });
}
