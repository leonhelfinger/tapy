import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  buildFeedbackBody,
  buildFeedbackMailto,
  FEEDBACK_RECIPIENT,
} from "@/lib/app-menu/feedback-mailto";
import { buildStatusRows } from "@/lib/app-menu/status-model";
import {
  describeBrowserSystem,
  describeSystem,
} from "@/lib/app-menu/system-description";
import { isAllowedExternalUrl } from "@/lib/app-menu/external-link";
import {
  formatRatesDate,
  loadRatesLastUpdatedAt,
  parseRatesLastUpdatedAt,
} from "@/lib/app-menu/rates-status";
import { SHORTCUT_ROWS } from "@/components/shell/shortcuts-dialog";
import { createTranslator } from "@/lib/i18n";
import { RELEASE } from "@/lib/release";

const t = createTranslator("de");

const FEEDBACK_INPUT = {
  subject: t("feedbackSubject", { version: RELEASE.version }),
  version: RELEASE.version,
  system: "macOS 15.1",
  language: "de",
  labels: {
    version: t("statusVersion"),
    system: t("statusSystem"),
    language: t("statusLanguage"),
  },
} as const;

describe("Feedback als mailto", () => {
  it("adressiert den Support und traegt die Version im Betreff", () => {
    const href = buildFeedbackMailto(FEEDBACK_INPUT);
    expect(href.startsWith(`mailto:${FEEDBACK_RECIPIENT}?`)).toBe(true);
    expect(FEEDBACK_RECIPIENT).toBe("support@gettapy.com");
    expect(href).not.toContain(" ");
    const subject = new URL(href).searchParams.get("subject");
    expect(subject).toBe(`Feedback zu Tapy ${RELEASE.version}`);
    expect(subject).toContain(RELEASE.version);
  });

  it("setzt Version, System und Sprache als drei Zeilen in dieser Folge", () => {
    const body = buildFeedbackBody(FEEDBACK_INPUT);
    expect(body.split("\n")).toEqual([
      `Version: ${RELEASE.version}`,
      "System: macOS 15.1",
      "Sprache: de",
    ]);
  });

  it("dekodiert den Rumpf unveraendert aus dem Link", () => {
    const href = buildFeedbackMailto(FEEDBACK_INPUT);
    const body = new URL(href).searchParams.get("body");
    expect(body).toBe(buildFeedbackBody(FEEDBACK_INPUT));
  });
});

describe("Lokaler Status", () => {
  const base = {
    t,
    version: RELEASE.version,
    releaseDate: RELEASE.date,
    ratesDate: "13. Nov. 2026",
    language: "de",
    system: { os: "macos", version: "15.1" },
    updatesEnabled: false,
  } as const;

  it("zeigt fuenf Zeilen mit Version, Datum, System, Kursen und Updates", () => {
    const rows = buildStatusRows(base);
    expect(rows.map((row) => row.label)).toEqual([
      "Version",
      "Veröffentlicht",
      "System",
      "Kurse",
      "Updates",
    ]);
    expect(rows[0].value).toBe(RELEASE.version);
    expect(rows[2].value).toBe("macOS 15.1");
    expect(rows[4].value).toBe("Aus");
  });

  it("nennt beim Kurs-Stand das Datum aus der mitgelieferten Kursdatei", () => {
    const rates = buildStatusRows(base)[3];
    expect(rates.value).toContain("13. Nov. 2026");
    expect(rates.value.toLowerCase()).toContain("stand");
  });

  it("erfindet keinen Kurs-Stand, wenn die Kursdatei fehlt", () => {
    const rates = buildStatusRows({ ...base, ratesDate: null })[3];
    expect(rates.value).toBe("—");
  });

  it("sagt An, sobald Updates aktiv sind", () => {
    const rows = buildStatusRows({ ...base, updatesEnabled: true });
    expect(rows[4].value).toBe("An");
  });

  it("laesst die Systemversion weg, wenn sie nicht bekannt ist", () => {
    const rows = buildStatusRows({
      ...base,
      system: { os: "browser", version: null },
    });
    expect(rows[2].value).toBe("—");
  });
});

describe("Systembeschreibung", () => {
  it("nennt Plattform und Version, wenn beide da sind", () => {
    expect(describeSystem({ os: "macos", version: "15.1" })).toBe(
      "macOS 15.1"
    );
  });

  it("nennt nur die Plattform im Browser", () => {
    expect(
      describeSystem(
        describeBrowserSystem(
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15"
        )
      )
    ).toBe("macOS");
  });

  it("erfindet keine Version aus dem eingefrorenen User-Agent", () => {
    expect(
      describeBrowserSystem(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
      ).version
    ).toBeNull();
  });

  it("erkennt Windows und Linux", () => {
    expect(describeBrowserSystem("Mozilla/5.0 (Windows NT 10.0)").os).toBe(
      "windows"
    );
    expect(describeBrowserSystem("Mozilla/5.0 (X11; Linux x86_64)").os).toBe(
      "linux"
    );
  });
});

describe("Tastenkuerzel-Dialog", () => {
  it("listet die Kuerzel, die im Code haengen", () => {
    expect(SHORTCUT_ROWS).toHaveLength(8);
    expect(SHORTCUT_ROWS.map((row) => row.keys)).toEqual([
      "⌘K",
      "⌘,",
      "⌘N",
      "⌘/",
      "⌘B",
      "⌘[",
      "⌘]",
      "Esc",
    ]);
  });

  it("haengt an die Syntaxhilfe kein Kuerzel", () => {
    const hints = SHORTCUT_ROWS.filter(
      (row) => row.actionPath === "syntaxHelpTitle"
    );
    expect(hints).toHaveLength(0);
  });

  it("hat keine doppelten Kuerzel", () => {
    const keys = SHORTCUT_ROWS.map((row) => row.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("Kurs-Stand aus der mitgelieferten Datei", () => {
  it("nennt den Tag des Builds in lokaler Zeit, nicht den UTC-Tag", () => {
    /* 00:30 Ortszeit ist in UTC noch der Vortag — genau der Fehler, den der
       Sicherungs-Dateiname schon einmal hatte. */
    const buildAt = new Date(2026, 0, 5, 0, 30).getTime();
    expect(formatRatesDate(buildAt, "de")).toBe("5. Jan. 2026");
  });

  it("formatiert denselben Tag in der Sprache der Oberflaeche", () => {
    const buildAt = new Date(2026, 10, 19, 14, 0).getTime();
    expect(formatRatesDate(buildAt, "en")).toBe("Nov 19, 2026");
  });

  it("verwirft fehlende oder unsinnige Zeitstempel", () => {
    expect(parseRatesLastUpdatedAt(null)).toBeNull();
    expect(parseRatesLastUpdatedAt({ lastUpdatedAt: "gestern" })).toBeNull();
    expect(parseRatesLastUpdatedAt({ lastUpdatedAt: 0 })).toBeNull();
    expect(parseRatesLastUpdatedAt({ lastUpdatedAt: 1794575006872 })).toBe(
      1794575006872
    );
  });

  it("holt die Datei ohne Netz und gibt den Zeitstempel zurueck", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ lastUpdatedAt: 1794575006872 }),
    });
    await expect(loadRatesLastUpdatedAt(fetcher)).resolves.toBe(
      1794575006872
    );
    expect(fetcher).toHaveBeenCalledWith("/api/rates", { cache: "no-store" });
  });

  it("bleibt still, wenn die Datei fehlt oder der Abruf scheitert", async () => {
    const notFound = vi.fn().mockResolvedValue({ ok: false });
    await expect(loadRatesLastUpdatedAt(notFound)).resolves.toBeNull();
    const broken = vi.fn().mockRejectedValue(new Error("kein Zugriff"));
    await expect(loadRatesLastUpdatedAt(broken)).resolves.toBeNull();
  });
});

describe("Erlaubte externe Ziele", () => {
  it("laesst mailto und die eigene Domain durch", () => {
    expect(isAllowedExternalUrl("mailto:support@gettapy.com")).toBe(true);
    expect(isAllowedExternalUrl("https://gettapy.com")).toBe(true);
    expect(isAllowedExternalUrl("https://gettapy.com/downloads")).toBe(true);
    expect(isAllowedExternalUrl("https://www.gettapy.com/")).toBe(true);
  });

  it("weist fremde Ziele, Dateien und Skripte ab", () => {
    expect(isAllowedExternalUrl("https://evil.example")).toBe(false);
    expect(isAllowedExternalUrl("https://gettapy.com.evil.example")).toBe(
      false
    );
    expect(isAllowedExternalUrl("file:///etc/passwd")).toBe(false);
    expect(isAllowedExternalUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedExternalUrl("http://gettapy.com")).toBe(false);
  });

  it("weist leere, eingerueckte und mehrzeilige Werte ab", () => {
    expect(isAllowedExternalUrl("")).toBe(false);
    expect(isAllowedExternalUrl(" mailto:support@gettapy.com")).toBe(false);
    expect(isAllowedExternalUrl("mailto:support@gettapy.com\nhttps://x")).toBe(
      false
    );
    expect(isAllowedExternalUrl("mailto:")).toBe(false);
  });
});

describe("App-Menue: kein Event als Argument", () => {
  const read = (file: string): string =>
    readFileSync(path.join(process.cwd(), file), "utf8");

  it("uebergibt Menue-Handler nie direkt an onClick", () => {
    // Ein direktes `onClick={props.onX}` reicht das Klick-Event als erstes
    // Argument weiter. `handleOpenSettings(event)` setzte damit den Tab auf
    // ein Event und der Einstellungen-Dialog rendert leer.
    const menu = read("src/components/shell/app-menu.tsx");
    expect(menu).not.toMatch(/onClick=\{props\.on/);
    const footer = read("src/components/shell/shell-footer-bar.tsx");
    expect(footer).not.toMatch(/onClick=\{props\.on/);
  });

  it("faengt ein Event im Tab-Parameter ab", () => {
    const hook = read("src/hooks/use-settings-dialog.ts");
    expect(hook).toContain('typeof nextTab === "string" ? nextTab : "general"');
  });
});
