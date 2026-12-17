/**
 * Ziele, die das Anwendungsmenue oeffnen darf.
 *
 * In der App bricht WKWebView eine `mailto:`- oder `https:`-Navigation ohne
 * Handler ab (dieselbe Ursache wie beim `blob:`-Download). Deshalb geht jeder
 * dieser Klicks ueber `open_external`; diese Liste ist die eine Regel, die
 * Browser-Fallback und App teilen. `src-tauri/src/lib.rs` prueft dieselbe
 * Regel noch einmal, bevor es `open` ruft.
 */

const ALLOWED_MAIL_TO_PREFIX = "mailto:";
const ALLOWED_HTTPS_PREFIX = "https://";
const ALLOWED_HOST = "gettapy.com";

export function isAllowedExternalUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== "string" || rawUrl.length === 0) return false;
  if (rawUrl.trim() !== rawUrl) return false;
  if (/[\s\u0000-\u001f]/.test(rawUrl)) return false;

  if (rawUrl.toLowerCase().startsWith(ALLOWED_MAIL_TO_PREFIX)) {
    return rawUrl.length > ALLOWED_MAIL_TO_PREFIX.length;
  }

  if (!rawUrl.startsWith(ALLOWED_HTTPS_PREFIX)) return false;
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === ALLOWED_HOST ||
        parsed.hostname.endsWith(`.${ALLOWED_HOST}`))
    );
  } catch {
    return false;
  }
}
