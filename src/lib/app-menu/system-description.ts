import { SystemInfo } from "@/lib/desktop/desktop-bridge";

/**
 * Anzeigenamen fuer das System im lokalen Status-Dialog.
 *
 * WKWebView friert die macOS-Version im User-Agent auf "10.15.7" ein; im
 * Browser gibt es deshalb nur den Namen der Plattform, ohne Version. In der
 * App liefert `system_info` (`src-tauri/src/lib.rs`) die echte Version.
 */

const SYSTEM_LABELS: Readonly<Record<string, string>> = {
  macos: "macOS",
  windows: "Windows",
  linux: "Linux",
};

export function describeSystem(info: SystemInfo): string {
  /* Nur bekannte Plattformen bekommen einen Namen: ein roher Wert wie
     "browser" waere eine Behauptung ueber das System, die niemand geprueft hat. */
  const name = SYSTEM_LABELS[info.os];
  if (!name) return "—";
  if (!info.version) return name;
  return `${name} ${info.version}`;
}

/**
 * Plattform aus dem User-Agent, ohne Version. Unbekannte Engines bleiben
 * leer, damit der Dialog nichts behauptet, was er nicht messen kann.
 */
export function describeBrowserSystem(userAgent: string): SystemInfo {
  if (/macintosh|mac os x/i.test(userAgent)) {
    return { os: "macos", version: null };
  }
  if (/windows/i.test(userAgent)) {
    return { os: "windows", version: null };
  }
  if (/linux/i.test(userAgent)) {
    return { os: "linux", version: null };
  }
  return { os: "", version: null };
}
