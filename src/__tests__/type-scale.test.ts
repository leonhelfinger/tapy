import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

const projectRoot = process.cwd();

function readChromeFiles(): ReadonlyArray<{ file: string; text: string }> {
  const roots = [path.join(projectRoot, "src/components")];
  const files: string[] = [path.join(projectRoot, "src/app/page.tsx")];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith(".tsx") || entry.name.endsWith(".ts")) {
        files.push(full);
      }
    }
  };
  roots.forEach(walk);
  return files.map((file) => ({
    file: path.relative(projectRoot, file),
    text: fs.readFileSync(file, "utf8"),
  }));
}

describe("Type-Skala im App-Chrome", () => {
  it("haelt text-ui und text-meta, wenn eine Textfarbe folgt", () => {
    // Regression: der Standard-Merge haelt `text-ui` fuer eine Farbe und wirft
    // die Groesse weg, sobald `text-foreground` folgt — dann erbt die Stelle
    // die 16 px des Browsers. Siehe `src/lib/utils.ts`.
    expect(cn("text-ui font-normal text-foreground")).toBe(
      "text-ui font-normal text-foreground"
    );
    expect(cn("text-meta text-muted-foreground")).toBe(
      "text-meta text-muted-foreground"
    );
    expect(cn("text-title text-foreground")).toBe("text-title text-foreground");
    expect(cn("text-display text-foreground")).toBe(
      "text-display text-foreground"
    );
  });

  it("definiert genau vier Schriftgroessen mit je einer Zeilenhoehe", () => {
    const css = fs.readFileSync(
      path.join(projectRoot, "src/app/globals.css"),
      "utf8"
    );
    expect(css).toContain("--text-meta: 11px;");
    expect(css).toContain("--text-meta--line-height: 14px;");
    expect(css).toContain("--text-ui: 13px;");
    expect(css).toContain("--text-ui--line-height: 18px;");
    expect(css).toContain("--text-title: 15px;");
    expect(css).toContain("--text-title--line-height: 20px;");
    expect(css).toContain("--text-display: 20px;");
    expect(css).toContain("--text-display--line-height: 26px;");
  });

  it("benutzt im Chrome keine Fremdgroessen und keine geerbte Zeilenhoehe", () => {
    const offenders: string[] = [];
    for (const { file, text } of readChromeFiles()) {
      text.split("\n").forEach((line, index) => {
        if (/\btext-(sm|base|lg|xl|2xl)\b/.test(line)) {
          offenders.push(`${file}:${index + 1} text-size`);
        }
        if (/\bleading-(relaxed|loose|tight)\b/.test(line)) {
          offenders.push(`${file}:${index + 1} line-height`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it("laedt nur Geist Mono als Monospace", () => {
    const matrix = fs.readFileSync(
      path.join(projectRoot, "src/app/editor-matrix.css"),
      "utf8"
    );
    const helpers = fs.readFileSync(
      path.join(projectRoot, "src/lib/editor-settings-helpers.ts"),
      "utf8"
    );
    expect(matrix).not.toContain("JetBrains Mono");
    expect(helpers).not.toContain("JetBrains Mono");
    expect(matrix).toContain("var(--font-geist-mono, 'Menlo')");
  });
});
