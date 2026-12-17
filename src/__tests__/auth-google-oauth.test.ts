import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { signInWithGoogle } from "@/lib/auth/auth-oauth";
import { getClientAuthSnapshot } from "@/lib/auth/auth-state";
import {
  findLastStatement,
  readMigrationStatements,
} from "./helpers/migration-sql";

describe("Google OAuth Production Hardening & Security Audit", () => {
  const root = process.cwd();

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("verifies secret hygiene: .env.example exists without secrets and .env.local is ignored", () => {
    const examplePath = path.join(root, ".env.example");
    expect(fs.existsSync(examplePath)).toBe(true);

    const exampleContent = fs.readFileSync(examplePath, "utf8");
    expect(exampleContent).toContain("NEXT_PUBLIC_SUPABASE_URL=");
    // Kein echtes Secret-Literal in der Vorlage: Muster-Check statt Wert-Vergleich
    const secretPrefix = ["GOCS", "PX-"].join("");
    expect(exampleContent).not.toMatch(
      new RegExp(`${secretPrefix}[A-Za-z0-9_-]{8,}`)
    );

    const gitignorePath = path.join(root, ".gitignore");
    const gitignoreContent = fs.readFileSync(gitignorePath, "utf8");
    expect(gitignoreContent).toContain(".env*");
  });

  it("refuses OAuth sign-in when Supabase is unconfigured and never commits a fake user", async () => {
    const result = await signInWithGoogle();
    expect(result).toEqual({ ok: false, error: "auth-unavailable" });
    expect(getClientAuthSnapshot()).toBeNull();
  });

  it("verifies handle_new_user and the signup trigger in the migration chain", () => {
    const statements = readMigrationStatements();

    const handleNewUser = findLastStatement(
      statements,
      /CREATE (OR REPLACE )?FUNCTION public\.handle_new_user\(\)/i
    );
    expect(handleNewUser).toBeDefined();
    expect(handleNewUser).toMatch(/SECURITY DEFINER/i);
    expect(handleNewUser).toMatch(/SET search_path TO 'public'/i);
    expect(handleNewUser).toContain("ON CONFLICT (id) DO UPDATE SET");
    expect(handleNewUser).toContain(
      "avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url)"
    );
    // Google's user metadata carries the avatar as "picture"; without this
    // fallback every Google signup stored a NULL avatar.
    expect(handleNewUser).toContain("NEW.raw_user_meta_data->>'picture'");
    // raw_user_meta_data is client controlled and the columns carry length
    // ceilings, so the trigger has to truncate before the INSERT. Without it a
    // long display name rolls back the whole signup.
    expect(handleNewUser).toContain("left(user_display_name, 100)");
    expect(handleNewUser).toContain("left(avatar, 1000)");
    // An empty avatar_url must not swallow the picture fallback. NULLIF has to
    // sit on each field, not around the COALESCE: COALESCE('', picture) is ''
    // and NULLIF('','') then throws the picture away.
    expect(handleNewUser).toContain("NULLIF(NEW.raw_user_meta_data->>'avatar_url', '')");
    expect(handleNewUser).toContain("NULLIF(NEW.raw_user_meta_data->>'picture', '')");
    expect(handleNewUser).not.toMatch(/NULLIF\s*\(\s*COALESCE/i);

    const signupTrigger = findLastStatement(
      statements,
      /CREATE TRIGGER on_auth_user_created/i
    );
    expect(signupTrigger).toBeDefined();
    expect(signupTrigger).toMatch(/AFTER INSERT ON auth\.users/i);
    expect(signupTrigger).toMatch(/EXECUTE FUNCTION handle_new_user\(\)/i);
  });

  it("verifies OAuth options specify openid email profile scopes and select_account prompt", async () => {
    const authOauthPath = path.join(root, "src/lib/auth/auth-oauth.ts");
    const code = fs.readFileSync(authOauthPath, "utf8");

    expect(code).toContain(
      'scopes: isGoogle ? "openid email profile" : "read:user user:email"'
    );
    expect(code).toContain('prompt: "select_account"');
    expect(code).not.toContain('prompt: "consent"');
    expect(code).not.toContain('access_type: "offline"');
    expect(code).not.toContain("Leon Helfinger");
  });
});
