import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readReleaseMetadata } from "./check-release-metadata.mjs";
import {
  computeSha256,
  createDesktopManifest,
  findReleaseDmg,
  serializeDesktopManifest,
} from "./lib/desktop-manifest.mjs";

const MANIFESTS = ["public/latest.json", "public/downloads/latest.json"];

function readManifestSha256(text) {
  try {
    const parsed = JSON.parse(text);
    return typeof parsed?.sha256 === "string" ? parsed.sha256 : null;
  } catch {
    return null;
  }
}

/**
 * Vergleicht die Manifeste im Baum mit dem, was der Generator schreibt.
 * Liegt ein DMG vor, wird der Hash dagegen geprueft. Ohne DMG kommt der
 * eingetragene Wert als Eingabe, damit Versions-, Datums- und Format-Drift
 * trotzdem auffallen — das wird ausdruecklich gemeldet, damit der Lauf nicht
 * wie eine Hash-Pruefung aussieht. `requireDmg` macht einen fehlenden DMG
 * zum Fehler; das ist der Lauf nach dem Release-Build.
 */
export function checkLandingManifests(projectRoot, { requireDmg = false } = {}) {
  const release = readReleaseMetadata(projectRoot);
  const errors = [];

  const dmgPath = findReleaseDmg(projectRoot, { required: requireDmg });
  const existing = MANIFESTS.map((relativePath) => ({
    relativePath,
    absolutePath: path.join(projectRoot, relativePath),
  }));

  const firstExisting = existing.find((entry) => fs.existsSync(entry.absolutePath));
  if (!dmgPath && !firstExisting) {
    throw new Error("[manifests] neither a DMG nor a manifest is present");
  }

  const recordedSha = firstExisting
    ? JSON.parse(fs.readFileSync(firstExisting.absolutePath, "utf8")).sha256
    : undefined;
  if (dmgPath) {
    console.log(`[manifests] DMG: ${dmgPath}`);
  } else {
    console.warn(
      "[manifests] no DMG present — the recorded hash was not verified against a build"
    );
  }
  const sha256 = dmgPath ? computeSha256(dmgPath) : recordedSha;

  const expected = serializeDesktopManifest(
    createDesktopManifest({
      version: release.version,
      date: release.date,
      sha256,
    })
  );

  const staleHashFiles = new Map();
  for (const entry of existing) {
    if (!fs.existsSync(entry.absolutePath)) {
      errors.push(`[manifests] ${entry.relativePath} is missing`);
      continue;
    }
    const actualText = fs.readFileSync(entry.absolutePath, "utf8");
    if (actualText === expected) continue;

    const actualSha = readManifestSha256(actualText);
    if (dmgPath && actualSha && actualSha !== sha256) {
      const files = staleHashFiles.get(actualSha) ?? [];
      files.push(entry.relativePath);
      staleHashFiles.set(actualSha, files);
      continue;
    }

    errors.push(
      `[manifests] ${entry.relativePath} differs from the generator output`
    );
  }

  // Zuerst die Zeile, die um 23 Uhr die Frage beantwortet: alter Hash oder falscher DMG?
  for (const [recordedSha, files] of staleHashFiles) {
    errors.unshift(
      `[manifests] recorded sha256 ${recordedSha} (${files.join(", ")}) does not match the DMG (${sha256}) — the manifests are older than the DMG; run npm run build again after the DMG was created`
    );
  }

  if (errors.length > 0) {
    throw new Error(errors.join("\n"));
  }
}

/**
 * Der Guard vergleicht echte Pfade: ueber einen symlinkten Pfad ist argv[1]
 * sonst ungleich import.meta.url, der Lauf endet still mit Exit 0 — ein
 * gruenes Nichts.
 */
function isEntryPoint(argvPath, moduleUrl) {
  if (!argvPath) return false;
  try {
    return fs.realpathSync(argvPath) === fs.realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}

if (isEntryPoint(process.argv[1], import.meta.url)) {
  const args = process.argv.slice(2);
  const rootArg = args.find((arg) => !arg.startsWith("--"));
  const projectRoot = rootArg
    ? path.resolve(rootArg)
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  try {
    checkLandingManifests(projectRoot, { requireDmg: args.includes("--require-dmg") });
    console.log("[manifests] OK — both manifests match the generator output");
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
