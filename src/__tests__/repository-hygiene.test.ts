import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

const SECRET_PATTERNS = [
  /sbp_[A-Za-z0-9]{20,}/,
  /sb_secret_[A-Za-z0-9_-]{10,}/,
  /GOCSPX-[A-Za-z0-9_-]{8,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];

const TEXT_FILE_PATTERN =
  /\.(ts|tsx|js|mjs|cjs|json|md|mdx|yml|yaml|toml|sql|txt|html|css)$/;

function trackedFiles(): string[] {
  return execFileSync("git", ["ls-files", "-z"], {
    cwd: root,
    encoding: "utf8",
  })
    .split("\0")
    .filter(Boolean);
}

describe("Repository hygiene", () => {
  it("tracks no environment files or local editor/MCP configuration", () => {
    const files = trackedFiles();
    expect(files).not.toContain(".env");
    expect(files).not.toContain(".env.local");
    expect(files.some((file) => file.startsWith(".cursor/"))).toBe(false);
    expect(files).toContain(".env.example");
  });

  it("tracks no credential-shaped strings", () => {
    const offenders: string[] = [];
    for (const file of trackedFiles()) {
      if (!TEXT_FILE_PATTERN.test(file)) continue;
      const content = fs.readFileSync(path.join(root, file), "utf8");
      for (const pattern of SECRET_PATTERNS) {
        if (pattern.test(content)) offenders.push(`${file} (${pattern.source})`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
