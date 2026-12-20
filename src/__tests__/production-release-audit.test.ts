import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  GET as healthRouteGet,
  dynamic as healthRouteDynamic,
} from "@/app/api/health/route";
import { onRequestGet as edgeHealthGet } from "../../functions/api/health";
import {
  findLastStatement,
  findStatements,
  readMigrationStatements,
} from "./helpers/migration-sql";

describe("Audit 4 / Schritt 4: Production Release, Observability & Security Audit", () => {
  const root = process.cwd();

  it("verifies Next.js static-export compliant health route handler", async () => {
    expect(healthRouteDynamic).toBe("force-static");

    const response = healthRouteGet();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.status).toBe("healthy");
    expect(body.app).toBe("tapy");
    expect(body.version).toBe("1.0.0");
    expect(body.services.engine).toBe("ready");
    expect(body.services.storage).toBe("local-first");
    expect(body.services.sync).toBe("operational");
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });

  it("verifies Cloudflare Pages Edge Health Worker function", async () => {
    const response = await edgeHealthGet();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");

    const body = await response.json();
    expect(body.status).toBe("healthy");
    expect(body.edge).toBe("cloudflare-pages");
    expect(body.services.engine).toBe("ready");
  });

  it("verifies ownership protection through the real migration chain", () => {
    const statements = readMigrationStatements();

    const ownershipGuard = findLastStatement(
      statements,
      /CREATE (OR REPLACE )?FUNCTION public\.prevent_sheet_owner_change\(\)/i
    );
    expect(ownershipGuard).toBeDefined();
    expect(ownershipGuard).toMatch(/SECURITY DEFINER/i);
    expect(ownershipGuard).toMatch(/SET search_path (?:TO|=) '?public/i);
    expect(ownershipGuard).toContain(
      "RAISE EXCEPTION 'Ownership (user_id) cannot be transferred or modified'"
    );
    expect(ownershipGuard).toMatch(
      /NEW\.user_id IS DISTINCT FROM OLD\.user_id/i
    );

    const ownershipTrigger = findLastStatement(
      statements,
      /CREATE TRIGGER trg_prevent_sheet_owner_change/i
    );
    expect(ownershipTrigger).toBeDefined();
    expect(ownershipTrigger).toMatch(/BEFORE UPDATE ON public\.sheets/i);
    expect(ownershipTrigger).toMatch(
      /EXECUTE FUNCTION public\.prevent_sheet_owner_change\(\)/i
    );

    const updatedAtGuard = findLastStatement(
      statements,
      /CREATE (OR REPLACE )?FUNCTION public\.handle_sheet_updated_at\(\)/i
    );
    expect(updatedAtGuard).toBeDefined();
    expect(updatedAtGuard).toMatch(/SECURITY DEFINER/i);
    expect(updatedAtGuard).toMatch(/SET search_path (?:TO|=) '?public/i);

    expect(
      findLastStatement(statements, /CREATE TRIGGER on_sheet_updated/i)
    ).toBeDefined();

    const updatePolicy = findLastStatement(
      statements,
      /POLICY "Users can update own or editable sheets"/i
    );
    expect(updatePolicy).toBeDefined();
    expect(updatePolicy).toMatch(/WITH CHECK/i);
    expect(updatePolicy).toMatch(/auth\.uid\(\)/);

    expect(
      findStatements(statements, /CREATE (OR REPLACE )?FUNCTION private\.is_sheet_owner\(/i)
    ).toHaveLength(1);
  });

  it("serves the checked updater manifest itself and only redirects the binaries", () => {
    const redirectsPath = path.join(root, "public/_redirects");
    expect(fs.existsSync(redirectsPath)).toBe(true);

    const redirects = fs.readFileSync(redirectsPath, "utf8");
    expect(redirects).toContain("/downloads/*.dmg");
    expect(redirects).toContain("/downloads/*.tar.gz");
    expect(redirects).toContain(
      "https://github.com/leonhelfinger/tapy/releases/latest/download/"
    );
    // Das committete, geprüfte Manifest wird ausgeliefert — nicht eines aus der CI
    // und nicht das Asset eines CI-Builds.
    expect(redirects).not.toMatch(/^\/latest\.json\s/m);
    expect(redirects).not.toMatch(/^\/downloads\/latest\.json\s/m);
  });

  it("verifies Web-CSP whitelist for Landing Page and secure API connections", () => {
    const headersPath = path.join(root, "public/_headers");
    expect(fs.existsSync(headersPath)).toBe(true);

    const headers = fs.readFileSync(headersPath, "utf8");
    // Landing Page Assets Whitelisted
    expect(headers).toContain("https://cdn.tailwindcss.com");
    expect(headers).toContain("https://fonts.googleapis.com");
    expect(headers).toContain("https://fonts.gstatic.com");

    // Cloudflare Web Analytics is injected on the custom domain; its CSP
    // allow-list entries belong in the audited header.
    expect(headers).toContain("https://static.cloudflareinsights.com");
    expect(headers).toContain("https://cloudflareinsights.com");

    // Least-Privilege Connect-Src
    expect(headers).toContain(
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://gettapy.com https://cloudflareinsights.com;"
    );
    expect(headers).not.toContain("api.frankfurter.app");
    expect(headers).not.toContain("api.binance.com");

    // Health-Check Bypass
    expect(headers).toContain("/api/health");
  });

});
