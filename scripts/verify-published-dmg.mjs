import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Prueft den DMG, der tatsaechlich ausgeliefert wird, gegen den Hash im
 * Manifest. `release:check` und `check-landing-manifests.mjs` sehen nur die
 * lokale Datei — ein aelterer Build, der versehentlich hochgeladen wurde,
 * bliebe dort unbemerkt. Das Manifest zeigt auf
 * `releases/latest/download/Tapy.dmg`, also ist das die Datei, die zaehlt.
 */
export const DEFAULT_BASE_URL = "https://gettapy.com";
export const PUBLISHED_PATH = "/downloads/Tapy.dmg";
export const MANIFEST_PATH = "public/latest.json";
export const PLATFORM_KEY = "darwin-aarch64";

/** Die URL, die der Download-Knopf tatsaechlich oeffnet. */
export function publishedUrl(baseUrl = DEFAULT_BASE_URL) {
  return new URL(PUBLISHED_PATH, baseUrl).toString();
}

export function sha256OfBytes(bytes) {
  return createHash("sha256").update(Buffer.from(bytes)).digest("hex");
}

/** Der erwartete Hash aus dem Manifest, das Pages ausliefert. */
export function readExpectedSha256(projectRoot) {
  const manifestPath = path.join(projectRoot, MANIFEST_PATH);
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (error) {
    throw new Error(`[published] cannot read ${MANIFEST_PATH}: ${error.message}`);
  }
  // Der Generator schreibt den Hash oben ins Manifest; der Plattform-Zweig
  // traegt nur signature und url. Beide Formen werden gelesen, damit ein
  // spaeterer Umzug des Feldes nicht still zu "kein Hash" wird.
  const platformSha = parsed?.platforms?.[PLATFORM_KEY]?.sha256;
  const topLevelSha = parsed?.sha256;
  const sha256 =
    typeof platformSha === "string" && platformSha.length > 0
      ? platformSha
      : topLevelSha;
  if (typeof sha256 !== "string" || sha256.length === 0) {
    throw new Error(
      `[published] ${MANIFEST_PATH} has no sha256 (neither top level nor platforms["${PLATFORM_KEY}"].sha256)`
    );
  }
  return sha256;
}

/**
 * Reiner Vergleich. Bekommt beide Hashes und die geprueften Quelle, damit die
 * Meldung bei einer Abweichung beide Werte nennt. `source` unterscheidet eine
 * URL von einer lokalen Datei — "serves" waere fuer einen Pfad falsch.
 */
export function comparePublishedHash({
  expectedSha256,
  actualSha256,
  url,
  source = "url",
}) {
  const verb = source === "file" ? "is" : "serves";
  if (expectedSha256 === actualSha256) {
    return {
      ok: true,
      message: `[published] OK — ${actualSha256} matches ${MANIFEST_PATH} (${url})`,
    };
  }
  return {
    ok: false,
    message:
      `[published] MISMATCH — ${MANIFEST_PATH} expects ${expectedSha256}, ` +
      `but ${url} ${verb} ${actualSha256}`,
  };
}

async function readRemoteBytes(url, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(url, { redirect: "follow" });
  } catch (error) {
    // Am Releasetag zaehlt die Ursache: DNS, TLS, kein Netz. undici legt
    // sie in `cause` ab; `message` ist immer nur "fetch failed".
    const reason = error?.cause instanceof Error ? error.cause.message : null;
    const cause = error instanceof Error ? error.message : String(error);
    throw new Error(`[published] cannot fetch ${url}: ${reason ? `${cause}: ${reason}` : cause}`);
  }
  if (!response || typeof response.arrayBuffer !== "function") {
    throw new Error(`[published] no response body for ${url}`);
  }
  if (response.ok === false) {
    throw new Error(`[published] ${url} answered ${response.status ?? "unknown"}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

/**
 * Holt den DMG (oder liest `localFile`) und vergleicht ihn mit dem Manifest.
 * `fetchImpl` ist injizierbar, damit der Test ohne Netz laeuft.
 */
export async function verifyPublishedDmg({
  projectRoot,
  baseUrl = DEFAULT_BASE_URL,
  url = publishedUrl(baseUrl),
  localFile = null,
  fetchImpl = fetch,
}) {
  const expectedSha256 = readExpectedSha256(projectRoot);
  const bytes = localFile
    ? new Uint8Array(fs.readFileSync(localFile))
    : await readRemoteBytes(url, fetchImpl);
  const actualSha256 = sha256OfBytes(bytes);
  const checkedUrl = localFile ?? url;
  const result = comparePublishedHash({
    expectedSha256,
    actualSha256,
    url: checkedUrl,
    source: localFile ? "file" : "url",
  });
  return { ...result, expectedSha256, actualSha256, url: checkedUrl };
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
  const localIndex = args.indexOf("--local");
  const localFile = localIndex === -1 ? null : args[localIndex + 1];
  const positional = args.filter(
    (arg, index) => !arg.startsWith("--") && index !== localIndex + 1
  );
  const projectRoot = positional[0]
    ? path.resolve(positional[0])
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  try {
    const result = await verifyPublishedDmg({ projectRoot, localFile });
    console.log(result.message);
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
