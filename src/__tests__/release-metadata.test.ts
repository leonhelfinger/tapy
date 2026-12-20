import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { translateKey } from "@/lib/i18n";
import { RELEASE, formatReleaseDate } from "@/lib/release";

const projectRoot = process.cwd();

function readJson(relativePath: string): { version: string } {
  return JSON.parse(
    fs.readFileSync(path.join(projectRoot, relativePath), "utf8")
  ) as { version: string };
}

describe("release metadata", () => {
  it("keeps both build manifests on the release.json version", () => {
    expect(readJson("package.json").version).toBe(RELEASE.version);
    expect(readJson("src-tauri/tauri.conf.json").version).toBe(RELEASE.version);
  });

  it("uses a real calendar day in YYYY-MM-DD form", () => {
    expect(RELEASE.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const [year, month, day] = RELEASE.date.split("-").map(Number);
    const parsed = new Date(Date.UTC(year, month - 1, day));
    expect(parsed.getUTCFullYear()).toBe(year);
    expect(parsed.getUTCMonth()).toBe(month - 1);
    expect(parsed.getUTCDate()).toBe(day);
  });

  it("formats the release day for the badge per language", () => {
    expect(formatReleaseDate(RELEASE.date, "de")).toBe("20. Dez. 2026");
    expect(formatReleaseDate(RELEASE.date, "en")).toBe("Dec 20, 2026");
  });

  it("injects the date into the badge text in every locale", () => {
    const formatted = formatReleaseDate(RELEASE.date, "de");
    const locales = ["de", "en", "es", "fr", "id", "it", "ja", "pt", "zh"];

    for (const locale of locales) {
      const text = translateKey(
        locale as Parameters<typeof translateKey>[0],
        "settings.dataSources.releaseDaySnapshot",
        { date: formatted }
      );
      expect(text).toContain(formatted);
      expect(text).not.toContain("{date}");
    }
  });

  it("mentions the release day in the notes for this version", () => {
    const notesPath = path.join(
      projectRoot,
      `RELEASE_NOTES_${RELEASE.version}.md`
    );
    expect(fs.existsSync(notesPath)).toBe(true);
    const notes = fs.readFileSync(notesPath, "utf8");
    const longGermanDate = new Intl.DateTimeFormat("de-DE", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${RELEASE.date}T00:00:00.000Z`));
    expect(notes).toContain(longGermanDate);
  });

  it("derives the landing manifest from release.json instead of the build clock", () => {
    const source = fs.readFileSync(
      path.join(projectRoot, "scripts/prepare-landing.mjs"),
      "utf8"
    );
    const manifestSource = fs.readFileSync(
      path.join(projectRoot, "scripts/lib/desktop-manifest.mjs"),
      "utf8"
    );
    expect(source).toContain("readReleaseMetadata(projectRoot)");
    expect(source).toContain("createDesktopManifest({");
    expect(manifestSource).toContain("pub_date: `${date}T00:00:00.000Z`");
    expect(source).not.toContain("new Date(");
    expect(manifestSource).not.toContain("new Date(");
  });
});

interface ReleaseFixtureOverrides {
  readonly packageVersion?: string;
  readonly downloadsManifestVersion?: string;
  readonly omitNotes?: boolean;
  readonly notesDate?: string;
}

function formatLongGermanDate(date: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00.000Z`));
}

const FIXTURE_FILES = [
  "release.json",
  "package.json",
  "src-tauri/tauri.conf.json",
  "public/latest.json",
  "public/downloads/latest.json",
];

function createReleaseFixture(overrides: ReleaseFixtureOverrides): string {
  const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "tapy-release-"));
  for (const relativePath of FIXTURE_FILES) {
    const targetPath = path.join(fixtureRoot, relativePath);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.copyFileSync(path.join(projectRoot, relativePath), targetPath);
  }
  const notesName = `RELEASE_NOTES_${RELEASE.version}.md`;
  if (!overrides.omitNotes) {
    const notesPath = path.join(fixtureRoot, notesName);
    fs.copyFileSync(path.join(projectRoot, notesName), notesPath);
    if (overrides.notesDate) {
      const notes = fs.readFileSync(notesPath, "utf8");
      fs.writeFileSync(
        notesPath,
        notes.replace(formatLongGermanDate(RELEASE.date), overrides.notesDate)
      );
    }
  }

  if (overrides.packageVersion) {
    const packagePath = path.join(fixtureRoot, "package.json");
    const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8")) as {
      version: string;
    };
    packageJson.version = overrides.packageVersion;
    fs.writeFileSync(packagePath, JSON.stringify(packageJson, null, 2));
  }
  if (overrides.downloadsManifestVersion) {
    const manifestPath = path.join(
      fixtureRoot,
      "public/downloads/latest.json"
    );
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      version: string;
    };
    manifest.version = overrides.downloadsManifestVersion;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
  return fixtureRoot;
}

function runChecker(fixtureRoot: string) {
  return spawnSync(
    process.execPath,
    ["scripts/check-release-metadata.mjs", fixtureRoot],
    { cwd: projectRoot, encoding: "utf8" }
  );
}

function runManifestChecker(fixtureRoot: string) {
  return spawnSync(
    process.execPath,
    ["scripts/check-landing-manifests.mjs", fixtureRoot, "--require-dmg"],
    { cwd: projectRoot, encoding: "utf8" }
  );
}

describe("release metadata checker", () => {
  it("accepts a consistent fixture", () => {
    const fixtureRoot = createReleaseFixture({});
    try {
      const result = runChecker(fixtureRoot);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain("[release:check] OK");
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("fails loudly when package.json drifts from release.json", () => {
    const fixtureRoot = createReleaseFixture({ packageVersion: "1.0.1" });
    try {
      const result = runChecker(fixtureRoot);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        "package.json version 1.0.1 != release.json 1.1.0"
      );
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("refuses a release without release notes", () => {
    const fixtureRoot = createReleaseFixture({ omitNotes: true });
    try {
      const result = runChecker(fixtureRoot);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("RELEASE_NOTES_1.1.0.md is missing");
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("names release.json as the source when the notes date drifts", () => {
    const fixtureRoot = createReleaseFixture({ notesDate: "21. Dezember 2026" });
    try {
      const result = runChecker(fixtureRoot);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        "does not mention the release date from release.json (20. Dezember 2026)"
      );
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("keeps the committed desktop manifests identical to the generator output", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/check-landing-manifests.mjs"],
      { cwd: projectRoot, encoding: "utf8" }
    );
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("[manifests] OK");
  });


  it("names both hashes when the DMG is newer than the manifests", () => {
    const fixtureRoot = createReleaseFixture({});
    try {
      const dmgDir = path.join(
        fixtureRoot,
        "src-tauri/target/release/bundle/dmg"
      );
      fs.mkdirSync(dmgDir, { recursive: true });
      fs.writeFileSync(path.join(dmgDir, "Tapy_1.1.0_aarch64.dmg"), "fresh dmg");

      const result = runManifestChecker(fixtureRoot);
      const recordedSha = (
        JSON.parse(
          fs.readFileSync(path.join(fixtureRoot, "public/latest.json"), "utf8")
        ) as { sha256: string }
      ).sha256;

      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        `recorded sha256 ${recordedSha} (public/latest.json, public/downloads/latest.json) does not match the DMG (`
      );
      expect(result.stderr).toContain("run npm run build again");
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });

  it("checks the downloads manifest as well as the updater manifest", () => {
    const fixtureRoot = createReleaseFixture({
      downloadsManifestVersion: "0.9.0",
    });
    try {
      const result = runChecker(fixtureRoot);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        "public/downloads/latest.json version 0.9.0 != release.json 1.1.0"
      );
    } finally {
      fs.rmSync(fixtureRoot, { recursive: true, force: true });
    }
  });
});
