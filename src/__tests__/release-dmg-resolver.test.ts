import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { findReleaseDmg } from "../../scripts/lib/desktop-manifest.mjs";

const created: string[] = [];

function makeRoot(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tapy-dmg-"));
  created.push(root);
  return root;
}

function writeDmg(root: string, directory: string, name: string, mtimeMs: number): string {
  const dir = path.join(root, directory);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, name);
  fs.writeFileSync(file, name);
  fs.utimesSync(file, mtimeMs / 1000, mtimeMs / 1000);
  return file;
}

afterEach(() => {
  for (const root of created.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

describe("findReleaseDmg", () => {
  it("takes the newest DMG across the plain and the cross-target location", () => {
    const root = makeRoot();
    writeDmg(root, "src-tauri/target/release/bundle/dmg", "old.dmg", 1_700_000_000_000);
    const fresh = writeDmg(
      root,
      "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg",
      "new.dmg",
      1_800_000_000_000
    );

    expect(findReleaseDmg(root)).toBe(fresh);
  });

  it("finds a DMG that only exists under a target triple", () => {
    const root = makeRoot();
    const file = writeDmg(
      root,
      "src-tauri/target/x86_64-apple-darwin/release/bundle/dmg",
      "cross.dmg",
      1_800_000_000_000
    );

    expect(findReleaseDmg(root)).toBe(file);
  });

  it("ignores an older DMG in the plain location when the cross build is newer", () => {
    const root = makeRoot();
    writeDmg(root, "src-tauri/target/release/bundle/dmg", "stale.dmg", 1_700_000_000_000);
    const newest = writeDmg(root, "src-tauri/target/release/bundle/dmg", "fresh.dmg", 1_800_000_000_000);

    expect(findReleaseDmg(root)).toBe(newest);
  });

  it("returns null without a DMG and throws when one is required", () => {
    const root = makeRoot();

    expect(findReleaseDmg(root)).toBeNull();
    expect(() => findReleaseDmg(root, { required: true })).toThrow(
      "[manifests] no DMG found under src-tauri/target"
    );
  });

  it("does not fall back to a DMG committed under public/downloads", () => {
    const root = makeRoot();
    writeDmg(root, "public/downloads", "Tapy.dmg", 1_800_000_000_000);

    expect(findReleaseDmg(root)).toBeNull();
  });
});
