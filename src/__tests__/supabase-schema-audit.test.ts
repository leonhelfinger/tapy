import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  findLastStatement,
  findStatements,
  readMigrationSources,
  readMigrationStatements,
} from "./helpers/migration-sql";

describe("Audit 3 / Schritt 3: Supabase Schema, CI/CD & Production Infrastructure Audit", () => {
  const root = process.cwd();

  it("verifies the replayed schema, RLS and policy ownership from the migrations", () => {
    const sources = readMigrationSources();
    const fileNames = sources.map((source) => source.fileName);
    expect(fileNames.length).toBeGreaterThanOrEqual(7);
    // Die Baseline steht am Anfang, danach gilt die lexikografische Reihenfolge
    // der Versionen — sonst überschreibt ein Fix die falsche Definition.
    expect(fileNames[0]).toBe("20261101000000_baseline_live_schema.sql");
    expect([...fileNames].sort((left, right) => left.localeCompare(right))).toEqual(
      fileNames
    );

    const statements = readMigrationStatements();

    for (const table of ["profiles", "sheets", "sheet_shares"]) {
      expect(
        findStatements(
          statements,
          new RegExp(`CREATE TABLE public\\.${table} \\(`, "i")
        )
      ).toHaveLength(1);
      expect(
        findLastStatement(
          statements,
          new RegExp(
            `ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`,
            "i"
          )
        )
      ).toBeDefined();
    }

    for (const indexName of [
      "idx_sheets_user_id",
      "idx_sheet_shares_sheet_id",
      "idx_sheet_shares_user_id",
    ]) {
      expect(
        findStatements(statements, new RegExp(indexName, "i"))
      ).toHaveLength(1);
    }

    for (const policy of [
      "Users can view own sheets or shared sheets",
      "Users can insert own sheets",
      "Users can update own or editable sheets",
      "Users can delete own sheets",
      "Users can view sheet shares",
      "Owners can insert sheet shares",
      "Owners can update sheet shares",
      "Owners can delete sheet shares",
      "Users can insert own profile",
      "Users can update own profile",
    ]) {
      expect(
        findLastStatement(statements, new RegExp(`POLICY \"${policy}\"`, "i"))
      ).toBeDefined();
    }

    const profileSelect = findLastStatement(
      statements,
      /POLICY "Users can view own profile"/i
    );
    expect(profileSelect).toBeDefined();
    expect(profileSelect).toMatch(/ON public\.profiles FOR SELECT/i);
    expect(profileSelect).toMatch(/TO authenticated/i);
    expect(profileSelect).toMatch(/USING \(\(SELECT auth\.uid\(\)\) = id\)/i);

    const legacyPolicy = findLastStatement(
      statements,
      /"Profiles are viewable by everyone"/i
    );
    expect(legacyPolicy).toMatch(/^DROP POLICY/i);

    expect(
      findLastStatement(statements, /CREATE TRIGGER on_auth_user_created/i)
    ).toMatch(/EXECUTE FUNCTION handle_new_user\(\)/i);
    expect(
      findLastStatement(statements, /CREATE TRIGGER on_sheet_updated/i)
    ).toMatch(/EXECUTE FUNCTION public\.handle_sheet_updated_at\(\)/i);
    expect(
      findLastStatement(
        statements,
        /CREATE TRIGGER trg_prevent_sheet_owner_change/i
      )
    ).toMatch(/EXECUTE FUNCTION public\.prevent_sheet_owner_change\(\)/i);

    // Payload ceilings. The quota check in the client is voluntary, so the
    // database carries the hard limits instead of trusting the UI.
    const limits: Array<[string, RegExp]> = [
      ["sheets_content_bytes_check", /octet_length\(content\) <= 1048576/i],
      ["sheets_title_length_check", /char_length\(title\) <= 255/i],
      ["sheets_folder_length_check", /char_length\(folder\) <= 100/i],
      ["profiles_display_name_length_check", /char_length\(display_name\) <= 100/i],
      ["profiles_avatar_url_length_check", /char_length\(avatar_url\) <= 1000/i],
      ["sheet_shares_invited_email_length_check", /char_length\(invited_email\) <= 255/i],
    ];

    for (const [constraint, pattern] of limits) {
      const added = findStatements(
        statements,
        new RegExp(`ADD CONSTRAINT ${constraint}`, "i")
      );
      expect(added).toHaveLength(1);
      expect(added[0]).toMatch(pattern);
      expect(added[0]).toMatch(/NOT VALID/i);
      expect(
        findStatements(
          statements,
          new RegExp(`VALIDATE CONSTRAINT ${constraint}`, "i")
        )
      ).toHaveLength(1);
    }
  });

  it("verifies GitHub Actions Hard-CI and Desktop Release workflows", () => {
    const ciPath = path.join(root, ".github/workflows/ci.yml");
    const releasePath = path.join(root, ".github/workflows/release.yml");

    expect(fs.existsSync(ciPath)).toBe(true);
    expect(fs.existsSync(releasePath)).toBe(true);

    const ci = fs.readFileSync(ciPath, "utf8");
    expect(ci).toContain("npm run lint");
    expect(ci).toContain("npx tsc --noEmit");
    expect(ci).toContain("npm run test");
    expect(ci).toContain("npm run build");
    expect(ci).toContain("npm run test:e2e");
    expect(ci).toContain("ms-playwright");
    expect(ci).toContain("actions/upload-artifact@v4");

    const release = fs.readFileSync(releasePath, "utf8");
    expect(release).toContain("build-desktop");
    // Ausgeliefert wird der lokal gepruefte DMG: die CI baut nur noch auf
    // ausdruecklichen Start zur Diagnose und darf kein Release erzeugen.
    expect(release).not.toContain("publish-release");
    expect(release).not.toContain("latest.json");
    expect(release).not.toContain("softprops/action-gh-release");
    expect(release).not.toContain("refs/tags/");
    expect(release).toContain("darwin-aarch64");
    // 1.0 ist arm64-only: kein Intel-Build, kein x86_64-Update-Zweig.
    expect(release).not.toContain("darwin-x86_64");
    expect(release).not.toContain("x86_64-apple-darwin");
  });

  it("verifies Cloudflare Pages headers, security policies and 25MB redirect rules", () => {
    const headersPath = path.join(root, "public/_headers");
    const redirectsPath = path.join(root, "public/_redirects");

    expect(fs.existsSync(headersPath)).toBe(true);
    expect(fs.existsSync(redirectsPath)).toBe(true);

    const headers = fs.readFileSync(headersPath, "utf8");
    expect(headers).toContain("Content-Security-Policy:");
    expect(headers).toContain("wss://*.supabase.co");
    expect(headers).toContain("X-Content-Type-Options: nosniff");
    expect(headers).toContain("X-Frame-Options: DENY");
    expect(headers).toContain("Strict-Transport-Security");
    expect(headers).toContain("max-age=31536000, immutable");

    const redirects = fs.readFileSync(redirectsPath, "utf8");
    expect(redirects).toContain("/downloads/Tapy.dmg");
    expect(redirects).toContain(
      "https://github.com/leonhelfinger/tapy-app/releases/latest/download/Tapy.dmg"
    );
    expect(redirects).toContain("302");
  });

  it("verifies PWA manifest configuration and root layout registration", () => {
    const manifestPath = path.join(root, "public/manifest.json");
    const layoutPath = path.join(root, "src/app/layout.tsx");

    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifestContent = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    expect(manifestContent.start_url).toBe("/app");
    expect(manifestContent.scope).toBe("/app");
    expect(manifestContent.display).toBe("standalone");

    const layout = fs.readFileSync(layoutPath, "utf8");
    expect(layout).toContain('manifest: "/manifest.json"');
  });

  it("verifies Tauri v2 Updater and secure CSP configuration", () => {
    const cargoTomlPath = path.join(root, "src-tauri/Cargo.toml");
    const tauriConfPath = path.join(root, "src-tauri/tauri.conf.json");
    const libRsPath = path.join(root, "src-tauri/src/lib.rs");

    const cargo = fs.readFileSync(cargoTomlPath, "utf8");
    expect(cargo).toContain('tauri-plugin-updater = "2"');

    const libRs = fs.readFileSync(libRsPath, "utf8");
    expect(libRs).toContain("tauri_plugin_updater::Builder::new().build()");

    const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, "utf8"));
    expect(tauriConf.plugins?.updater?.pubkey).toBeTruthy();
    expect(tauriConf.plugins?.updater?.endpoints).toContain(
      "https://gettapy.com/latest.json"
    );
    expect(tauriConf.app?.security?.csp).toContain("wss://*.supabase.co");
  });
});
