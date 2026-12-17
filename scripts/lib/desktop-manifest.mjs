import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const UPDATE_URL =
  "https://github.com/leonhelfinger/tapy-app/releases/latest/download/Tapy.app.tar.gz";

/**
 * Baut das Updater-Manifest. Eine Quelle fuer out/ und public/, damit ein
 * Build den Arbeitsbaum nicht veraendert.
 */
export function createDesktopManifest({ version, date, sha256 }) {
  return {
    version,
    notes: `Tapy ${version} — Ultra-crafted, keyboard-first calculator for macOS in signature Linear design aesthetic.`,
    pub_date: `${date}T00:00:00.000Z`,
    platforms: {
      // 1.0 wird ausschliesslich als Apple-Silicon-Build ausgeliefert.
      "darwin-aarch64": {
        signature: "",
        url: UPDATE_URL,
      },
    },
    sha256,
  };
}

/** Deterministische Serialisierung: zwei Leerzeichen Einrueckung, ein Zeilenumbruch am Ende. */
export function serializeDesktopManifest(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** Alle Ablagen, in denen `tauri build` einen DMG hinterlassen kann. */
function listDmgDirectories(projectRoot) {
  const targetDir = path.join(projectRoot, "src-tauri", "target");
  const directories = [path.join(targetDir, "release", "bundle", "dmg")];
  if (fs.existsSync(targetDir)) {
    for (const entry of fs.readdirSync(targetDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      directories.push(path.join(targetDir, entry.name, "release", "bundle", "dmg"));
    }
  }
  return directories;
}

/**
 * Der neueste DMG unter allen Ablagen: `target/release/bundle/dmg` (Build ohne
 * `--target`) und `target/<triple>/release/bundle/dmg` (Cross-Build, z. B.
 * `aarch64-apple-darwin`). Der neueste gewinnt, weil ein alter DMG neben dem
 * neuen liegen bleibt und sonst als "verified" durchginge.
 */
export function findReleaseDmg(projectRoot, { required = false } = {}) {
  const candidates = [];
  for (const directory of listDmgDirectories(projectRoot)) {
    if (!fs.existsSync(directory)) continue;
    for (const file of fs.readdirSync(directory)) {
      if (!file.endsWith(".dmg")) continue;
      const absolutePath = path.join(directory, file);
      const stat = fs.statSync(absolutePath);
      if (!stat.isFile()) continue;
      candidates.push({ absolutePath, mtimeMs: stat.mtimeMs });
    }
  }

  if (candidates.length === 0) {
    if (required) {
      throw new Error(
        "[manifests] no DMG found under src-tauri/target (release/ or <triple>/release/bundle/dmg)"
      );
    }
    return null;
  }

  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return candidates[0].absolutePath;
}

export function computeSha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

/** Schreibt die Manifeste an alle vier Ziele; gibt den Inhalt zurueck. */
export function writeDesktopManifests({ projectRoot, outDir, manifest }) {
  const contents = serializeDesktopManifest(manifest);
  const targets = [
    path.join(outDir, "latest.json"),
    path.join(outDir, "downloads", "latest.json"),
    path.join(projectRoot, "public", "latest.json"),
    path.join(projectRoot, "public", "downloads", "latest.json"),
  ];
  for (const target of targets) {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, contents);
  }
  return contents;
}
