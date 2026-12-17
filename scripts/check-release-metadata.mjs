import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultProjectRoot = path.resolve(__dirname, "..");

/**
 * Validates release.json and every mirrored copy of the version.
 * Returns the parsed release metadata for callers that need it.
 */
export function readReleaseMetadata(projectRoot) {
  const release = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "release.json"), "utf8")
  );

  const errors = [];

  if (!/^\d{4}-\d{2}-\d{2}$/.test(release.date)) {
    errors.push(`release.json: date "${release.date}" is not YYYY-MM-DD`);
  }

  const [year, month, day] = release.date.split("-").map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    errors.push(`release.json: date "${release.date}" is not a real day`);
  }

  if (!/^\d+\.\d+\.\d+$/.test(release.version)) {
    errors.push(`release.json: version "${release.version}" is not semver`);
  }

  const packageJson = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "package.json"), "utf8")
  );
  if (packageJson.version !== release.version) {
    errors.push(
      `package.json version ${packageJson.version} != release.json ${release.version}`
    );
  }

  const tauriConfig = JSON.parse(
    fs.readFileSync(path.join(projectRoot, "src-tauri/tauri.conf.json"), "utf8")
  );
  if (tauriConfig.version !== release.version) {
    errors.push(
      `src-tauri/tauri.conf.json version ${tauriConfig.version} != release.json ${release.version}`
    );
  }

  // Beide ausgelieferten Manifeste: das Update-Manifest und das
  // Download-Manifest der Landing-Seite.
  for (const manifestRelativePath of [
    "public/latest.json",
    "public/downloads/latest.json",
  ]) {
    const manifestPath = path.join(projectRoot, manifestRelativePath);
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (manifest.version !== release.version) {
      errors.push(
        `${manifestRelativePath} version ${manifest.version} != release.json ${release.version}`
      );
    }
  }

  const releaseNotesPath = path.join(
    projectRoot,
    `RELEASE_NOTES_${release.version}.md`
  );
  if (!fs.existsSync(releaseNotesPath)) {
    // Ein Release ohne Release-Notes darf es nicht geben.
    errors.push(`${path.basename(releaseNotesPath)} is missing`);
  } else {
    const notes = fs.readFileSync(releaseNotesPath, "utf8");
    const longGermanDate = new Intl.DateTimeFormat("de-DE", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(parsedDate);
    if (!notes.includes(longGermanDate)) {
      errors.push(
        `${path.basename(releaseNotesPath)} does not mention the release date from release.json (${longGermanDate})`
      );
    }
  }

  if (errors.length > 0) {
    // Bewusst throw statt process.exit: so ist der Fehlerpfad testbar.
    throw new Error(
      [
        "[release:check] Release metadata is inconsistent:",
        ...errors.map((error) => `  - ${error}`),
      ].join("\n")
    );
  }

  return release;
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
  // Optionales Root-Argument, damit der Fehlerpfad gegen ein Fixture testbar ist.
  const cliProjectRoot = process.argv[2]
    ? path.resolve(process.argv[2])
    : defaultProjectRoot;
  try {
    const release = readReleaseMetadata(cliProjectRoot);
    console.log(
      `[release:check] OK — ${release.version}, ${release.date} (one source: release.json)`
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
