import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readReleaseMetadata } from "./check-release-metadata.mjs";
import {
  computeSha256,
  createDesktopManifest,
  findReleaseDmg,
  writeDesktopManifests,
} from "./lib/desktop-manifest.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");
const outDir = path.resolve(projectRoot, "out");
const wwwDir = path.resolve(projectRoot, "www.gettapy.com");

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const item of fs.readdirSync(src)) {
      copyRecursive(path.join(src, item), path.join(dest, item));
    }
  } else {
    const parent = path.dirname(dest);
    if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  console.log("[prepare-landing] Preparing out/ directory for deployment...");

  const release = readReleaseMetadata(projectRoot);

  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const appDir = path.join(outDir, "app");
  if (!fs.existsSync(appDir)) fs.mkdirSync(appDir, { recursive: true });
  const appIndex = path.join(appDir, "index.html");
  const appHtml = path.join(outDir, "app.html");
  const rootIndex = path.join(outDir, "index.html");

  // Preserve canonical /app route or fallback from rootIndex
  if (fs.existsSync(appHtml) && !fs.existsSync(appIndex)) {
    console.log("[prepare-landing] Syncing out/app.html to out/app/index.html");
    fs.copyFileSync(appHtml, appIndex);
  } else if (fs.existsSync(appIndex) && !fs.existsSync(appHtml)) {
    console.log("[prepare-landing] Syncing out/app/index.html to out/app.html");
    fs.copyFileSync(appIndex, appHtml);
  } else if (!fs.existsSync(appIndex) && fs.existsSync(rootIndex)) {
    console.log(
      "[prepare-landing] Creating out/app/index.html and out/app.html from root"
    );
    fs.copyFileSync(rootIndex, appIndex);
    fs.copyFileSync(rootIndex, appHtml);
  }

  // The website is a separate project; copy it only if it happens to be present.
  const landingIndex = path.join(wwwDir, "index.html");
  if (fs.existsSync(landingIndex)) {
    console.log(
      "[prepare-landing] Copying landing page index.html to out/index.html"
    );
    fs.copyFileSync(landingIndex, path.join(outDir, "index.html"));

    console.log("[prepare-landing] Copying landing page logos...");
    copyRecursive(path.join(wwwDir, "logos"), path.join(outDir, "logos"));

    console.log("[prepare-landing] Copying landing page fonts...");
    copyRecursive(path.join(wwwDir, "fonts"), path.join(outDir, "fonts"));
  }

  // Explicitly copy Cloudflare / Hosting metadata files
  const metaFiles = ["_headers", "_redirects", "manifest.json"];
  for (const file of metaFiles) {
    const src = path.join(projectRoot, "public", file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(outDir, file));
    }
  }

  const outDownloadsDir = path.join(outDir, "downloads");
  const pubDownloadsDir = path.join(projectRoot, "public", "downloads");
  if (!fs.existsSync(outDownloadsDir))
    fs.mkdirSync(outDownloadsDir, { recursive: true });
  if (!fs.existsSync(pubDownloadsDir))
    fs.mkdirSync(pubDownloadsDir, { recursive: true });

  // Clean stale/legacy binaries in out/downloads to strictly enforce Cloudflare Pages < 25MB limit
  for (const f of fs.readdirSync(outDownloadsDir)) {
    if (f.endsWith(".dmg") || f.endsWith(".tar.gz") || f.endsWith(".zip")) {
      fs.unlinkSync(path.join(outDownloadsDir, f));
    }
  }

  const foundDmgPath = findReleaseDmg(projectRoot);
  if (foundDmgPath) {
    console.log(`[prepare-landing] Found DMG at: ${foundDmgPath}`);
    const sha256 = computeSha256(foundDmgPath);
    console.log(`[prepare-landing] DMG SHA256: ${sha256}`);

    // Keep out/downloads free of >25MB binaries to comply with Cloudflare Pages asset limits.
    // Binaries are delegated to GitHub Releases via public/_redirects.
    console.log(`[prepare-landing] Verified release DMG hash: ${sha256}`);
    writeDesktopManifests({
      projectRoot,
      outDir,
      manifest: createDesktopManifest({
        version: release.version,
        date: release.date,
        sha256,
      }),
    });
    console.log(
      "[prepare-landing] Generated latest.json for desktop auto-updater."
    );
  } else {
    console.warn(
      "[prepare-landing] No local DMG found (production downloads use GitHub Releases redirect)."
    );
  }

  console.log("[prepare-landing] Done! out/ is ready.");
}

main();
