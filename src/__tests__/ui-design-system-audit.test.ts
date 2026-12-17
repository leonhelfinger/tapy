import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function getSourceFiles(dir: string, excludeDirs: string[] = []): string[] {
  const results: string[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!excludeDirs.some((excluded) => fullPath.includes(excluded))) {
        results.push(...getSourceFiles(fullPath, excludeDirs));
      }
    } else if (
      (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) &&
      !entry.name.endsWith(".test.ts") &&
      !entry.name.endsWith(".test.tsx") &&
      !entry.name.endsWith(".d.ts")
    ) {
      results.push(fullPath);
    }
  }

  return results;
}

describe("UI & Design System Architecture Audit", () => {
  it("enforces strict <= 250 LOC limit across all src/components (excluding shadcn/ui) and src/app files", () => {
    const projectRoot = process.cwd();
    const componentsDir = path.resolve(projectRoot, "src/components");
    const appDir = path.resolve(projectRoot, "src/app");

    const componentFiles = getSourceFiles(componentsDir, ["src/components/ui"]);
    const appFiles = getSourceFiles(appDir);

    const allFiles = [...componentFiles, ...appFiles];
    expect(allFiles.length).toBeGreaterThan(20);

    const violations: Array<{ file: string; lines: number }> = [];

    for (const filePath of allFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      const lineCount = content.split("\n").length;
      if (lineCount > 250) {
        const relativePath = path.relative(projectRoot, filePath);
        violations.push({ file: relativePath, lines: lineCount });
      }
    }

    expect(
      violations,
      `Files exceeding 250 LOC ceiling: ${JSON.stringify(violations, null, 2)}`
    ).toEqual([]);
  });

  it("verifies zero illegal inline style tags in extracted component modules (shadcn/no-inline-styles compliance)", () => {
    const projectRoot = process.cwd();
    const componentsDir = path.resolve(projectRoot, "src/components");
    const componentFiles = getSourceFiles(componentsDir, ["src/components/ui"]);

    const styleViolations: string[] = [];

    for (const filePath of componentFiles) {
      const content = fs.readFileSync(filePath, "utf8");
      // Check for inline style prop in JSX: style={{ or style={
      if (/style=\{\{/.test(content)) {
        styleViolations.push(path.relative(projectRoot, filePath));
      }
    }

    expect(
      styleViolations,
      `Components containing inline styles: ${JSON.stringify(styleViolations)}`
    ).toEqual([]);
  });

  it("verifies page.tsx keyboard handler includes modal guard and left sidebar bridge", () => {
    const pagePath = path.resolve(process.cwd(), "src/app/page.tsx");
    const shortcutsPath = path.resolve(
      process.cwd(),
      "src/hooks/use-page-shortcuts.ts"
    );
    const content = fs.existsSync(shortcutsPath)
      ? fs.readFileSync(pagePath, "utf8") +
        fs.readFileSync(shortcutsPath, "utf8")
      : fs.readFileSync(pagePath, "utf8");

    expect(content).toContain("isAnyModalOpen");
    expect(content).toContain("tapy:toggle-left-sidebar");
    expect(content).toContain("isInput");
  });

  it("verifies quick-switch-tabs adheres to WAI-ARIA tablist standard", () => {
    const tabsPath = path.resolve(
      process.cwd(),
      "src/components/quick-switch-tabs.tsx"
    );
    const content = [
      fs.readFileSync(tabsPath, "utf8"),
      fs.readFileSync(
        path.resolve(process.cwd(), "src/components/quick-tab-items.tsx"),
        "utf8"
      ),
    ].join("\n");

    expect(content).toContain('role="tablist"');
    expect(content).toContain('role="tab"');
  });

  it("verifies settings-dialog eliminated MacWindowTrafficLights and has singular XIcon close", () => {
    const dialogPath = path.resolve(
      process.cwd(),
      "src/components/settings-dialog.tsx"
    );
    const content = fs.readFileSync(dialogPath, "utf8");

    expect(content).not.toContain("MacWindowTrafficLights");
    expect(content).toContain("showCloseButton={false}");
  });

  it("verifies mobile-workspace passes hideFloatingTotal to ResultsOutputColumn and renders singular floating total", () => {
    const mobilePath = path.resolve(
      process.cwd(),
      "src/components/editor/mobile-workspace.tsx"
    );
    const content = fs.readFileSync(mobilePath, "utf8");

    expect(content).toContain("hideFloatingTotal={true}");
    expect(content).toContain("<FloatingTotalWidget");
  });
});

describe("Trennkanten der Shell", () => {
  // QA-Blocker zu c6590cb: die Innenkante Editor/Ergebnisspalte hatte 0
  // Geraetepixel, weil der Resizer auf `bg-transparent` stand. Die Kante trägt
  // ihre Linie selbst; an der Sidebar-Kante bleibt sie transparent, weil dort
  // der Tonunterschied trennt (`overlaps`).
  it("gibt der Innenkante eine Haarlinie und der Sidebar-Kante keine", () => {
    const source = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/editor/desktop-islands.tsx"),
      "utf8"
    );

    expect(source).toContain(
      'props.line === false ? "bg-transparent" : "bg-hairline"'
    );

    const leftCall = source.slice(
      source.indexOf("export function DesktopLeftSidebarIsland"),
      source.indexOf("export interface DesktopRightResultsIslandProps")
    );
    expect(leftCall).toContain("overlaps");
    expect(leftCall).toContain("line={false}");

    const rightCall = source.slice(
      source.indexOf("export function DesktopRightResultsIsland")
    );
    expect(rightCall).toContain("<WorkspaceResizeSeparator");
    expect(rightCall).not.toContain("line={false}");
  });
});
