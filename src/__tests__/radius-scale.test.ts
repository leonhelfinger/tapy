import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
}

function filesUnder(relativeDir: string): ReadonlyArray<string> {
  const files: string[] = [];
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
  walk(path.join(projectRoot, relativeDir));
  return files;
}

describe("Radien-Rollen", () => {
  it("kennt genau drei Werte plus rund: 4, 6, 8", () => {
    const css = read("src/app/globals.css");
    expect(css).toContain("--radius-sm: 4px;");
    expect(css).toContain("--radius-md: 6px;");
    expect(css).toContain("--radius-lg: 8px;");
  });

  it("legt Karten, Zeilen, Buttons und Tabs auf 6 px", () => {
    expect(read("src/components/ui/card.tsx")).toContain("rounded-md bg-card");
    expect(read("src/components/ui/tabs.tsx")).toContain(
      "justify-center rounded-md p-0.5"
    );
    const mobile = read("src/components/editor/mobile-workspace.tsx");
    expect(mobile.match(/overflow-hidden rounded-md bg-white/g)).toHaveLength(2);
    expect(mobile).not.toContain("overflow-hidden rounded-lg bg-white");
    expect(read("src/components/header.tsx")).not.toContain("size-8 rounded-lg");
    expect(read("src/components/header-primitives.tsx")).not.toContain(
      "size-8 rounded-lg"
    );
    expect(read("src/components/settings-dialog.tsx")).not.toContain(
      "size-8 rounded-lg"
    );
  });

  it("laesst 8 px nur auf schwebenden Flaechen", () => {
    const floating = [
      "src/components/ui/dialog.tsx",
      "src/components/ui/alert-dialog.tsx",
      "src/components/ui/dropdown-menu.tsx",
      "src/components/ui/popover.tsx",
      "src/components/ui/select.tsx",
      "src/components/ui/tooltip.tsx",
    ];
    for (const file of floating) {
      expect(read(file)).toContain("rounded-lg");
    }
    // Karten-Komponente und Panels sind keine schwebenden Flaechen.
    expect(read("src/components/ui/card.tsx")).not.toContain("rounded-lg");
    expect(read("src/components/history-drawer.tsx")).not.toContain("rounded-lg");
    expect(read("src/components/editor/mobile-workspace.tsx")).not.toContain(
      "rounded-lg"
    );
  });

  it("leitet keinen Radius aus einem anderen ab und nutzt keinen vierten Wert", () => {
    const offenders: string[] = [];
    for (const file of filesUnder("src/components")) {
      const text = fs.readFileSync(file, "utf8");
      const relative = path.relative(projectRoot, file);
      text.split("\n").forEach((line, index) => {
        if (/rounded-\[calc\(var\(--radius/.test(line)) {
          offenders.push(`${relative}:${index + 1} calc`);
        }
        if (/\brounded-(xl|2xl|3xl)\b/.test(line)) {
          offenders.push(`${relative}:${index + 1} fourth radius`);
        }
      });
    }
    expect(offenders).toEqual([]);
  });
});
