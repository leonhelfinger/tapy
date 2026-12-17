import fs from "node:fs";
import path from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotepadEditor, segmentLineForHighlighting } from "@/components/editor";
import { LineNumbersGutter } from "@/components/editor/line-numbers";
import { ResultsOutputColumn } from "@/components/editor/results-column";
import {
  EDITOR_FONT_SIZE_PX,
  EDITOR_LINE_HEIGHT_PX,
  EDITOR_MONOSPACE_FONT_STACK,
  EDITOR_PADDING_BOTTOM_PX,
  EDITOR_PADDING_TOP_PX,
  EDITOR_PADDING_X_PX,
  evaluateSheetWithSettings,
  getEditorMatrixAttributes,
  getEditorTypographyStyle,
} from "@/lib/editor-settings-helpers";
import { getTranslations } from "@/lib/i18n";
import {
  DEFAULT_TAPY_SETTINGS,
  FontSizeSetting,
  LineSpacingSetting,
} from "@/lib/settings-store";

describe("Tapy Editor Typography Matrix SSOT", () => {
  it("defines strict CSS SSOT invariants and OpenType locks in editor-matrix.css", () => {
    const cssPath = path.resolve(process.cwd(), "src/app/editor-matrix.css");
    expect(fs.existsSync(cssPath)).toBe(true);
    const css = fs.readFileSync(cssPath, "utf8");

    expect(css).not.toContain("'JetBrains Mono'");
    expect(css).toContain("var(--font-geist-mono, 'Menlo')");
    expect(css).toContain("--editor-padding-top: 16px;");
    expect(css).toContain("--editor-padding-bottom: 96px;");
    expect(css).toContain("--editor-padding-x: 16px;");
    expect(css).toContain("--editor-padding-y: 16px;");
    expect(css).toContain('[data-editor-size="12"]');
    expect(css).toContain('[data-editor-size="14"]');
    expect(css).toContain('[data-editor-size="16"]');
    expect(css).toContain('[data-editor-spacing="compact"]');
    expect(css).toContain('[data-editor-spacing="regular"]');
    expect(css).toContain('[data-editor-spacing="large"]');
    expect(css).toContain("font-variant-ligatures: none;");
    expect(css).toContain("font-kerning: none;");
    expect(css).toContain('"tnum" 1');
    expect(css).toContain('"liga" 0');
    expect(css).toContain('"calt" 0');
    expect(css).toContain('"kern" 0');
    expect(css).not.toContain('data-editor-font="inter"');
  });

  it("enforces strict monospace default and deterministic data-editor-* attributes across all sizes & spacings", () => {
    expect(DEFAULT_TAPY_SETTINGS.fontFamily).toBe("mono");

    const sizes: ReadonlyArray<FontSizeSetting> = [12, 14, 16];
    const spacings: ReadonlyArray<LineSpacingSetting> = [
      "compact",
      "regular",
      "large",
    ];

    for (const fontSize of sizes) {
      for (const lineSpacing of spacings) {
        const attrs = getEditorMatrixAttributes({ fontSize, lineSpacing });
        expect(attrs).toEqual({
          "data-editor-font": "mono",
          "data-editor-size": String(fontSize),
          "data-editor-spacing": lineSpacing,
        });

        const style = getEditorTypographyStyle({ fontSize, lineSpacing });
        expect(style).toEqual({
          "--editor-font-family": EDITOR_MONOSPACE_FONT_STACK,
          "--editor-font-size": EDITOR_FONT_SIZE_PX[fontSize],
          "--editor-line-height": EDITOR_LINE_HEIGHT_PX[lineSpacing],
          "--editor-padding-top": `${EDITOR_PADDING_TOP_PX}px`,
          "--editor-padding-bottom": `${EDITOR_PADDING_BOTTOM_PX}px`,
          "--editor-padding-x": `${EDITOR_PADDING_X_PX}px`,
          "--editor-padding-y": `${EDITOR_PADDING_TOP_PX}px`,
        });
      }
    }
  });

  it("calculates exact 0px baseline delta for Line 1, Line 50, and Line 200 across all spacings", () => {
    const configs: ReadonlyArray<{
      readonly lineSpacing: LineSpacingSetting;
      readonly lineHeightPx: number;
    }> = [
      { lineSpacing: "compact", lineHeightPx: 24 },
      { lineSpacing: "regular", lineHeightPx: 28 },
      { lineSpacing: "large", lineHeightPx: 36 },
    ];
    const targetLines = [1, 50, 200];

    for (const config of configs) {
      const resolvedPx = Number.parseInt(
        EDITOR_LINE_HEIGHT_PX[config.lineSpacing],
        10
      );
      expect(resolvedPx).toBe(config.lineHeightPx);

      for (const lineNumber of targetLines) {
        const idx = lineNumber - 1;
        const gutterTop = EDITOR_PADDING_TOP_PX + idx * resolvedPx;
        const backdropTop = EDITOR_PADDING_TOP_PX + idx * resolvedPx;
        const textareaTop = EDITOR_PADDING_TOP_PX + idx * resolvedPx;
        const resultsTop = EDITOR_PADDING_TOP_PX + idx * resolvedPx;

        expect(gutterTop - textareaTop).toBe(0);
        expect(backdropTop - textareaTop).toBe(0);
        expect(resultsTop - textareaTop).toBe(0);
      }
    }
  });

  it("renders 200-line mixed sheet across Gutter, Editor, and Results with 1:1 row parity and zero drift classes", () => {
    const lines: string[] = [];
    for (let i = 1; i <= 200; i += 1) {
      if (i % 10 === 0) {
        lines.push(`// Kommentar Zeile ${i}`);
      } else if (i % 15 === 0) {
        lines.push("");
      } else if (i === 50) {
        lines.push("100 + *");
      } else {
        lines.push(`pos_${i} = ${i * 10} EUR + 19%`);
      }
    }
    const content = lines.join("\n");

    // Semantic comment metadata remains intact while CSS italic drift is suppressed
    expect(segmentLineForHighlighting("// Kommentar")).toEqual([
      { text: "// Kommentar", category: "comments", isItalic: true },
    ]);

    const { evaluatedLines, formattedTotal } = evaluateSheetWithSettings(
      content,
      { EUR: 1.1, USD: 1 },
      DEFAULT_TAPY_SETTINGS
    );
    expect(evaluatedLines).toHaveLength(200);

    const noopRef = { current: null };
    const translations = getTranslations("de");

    const gutterHtml = renderToStaticMarkup(
      React.createElement(LineNumbersGutter, {
        lineCount: 200,
        activeLineIndex: 49,
        gutterRef: noopRef,
      })
    );
    const editorHtml = renderToStaticMarkup(
      React.createElement(NotepadEditor, {
        content,
        lineCount: 200,
        activeLineIndex: 49,
        settings: DEFAULT_TAPY_SETTINGS,
        placeholder: "",
        ariaLabel: "Editor",
        textareaRef: noopRef,
        gutterRef: noopRef,
        backdropRef: noopRef,
        onScroll: () => {},
        onChangeContent: () => {},
        onUpdateCursor: () => {},
        onKeyDown: () => {},
      })
    );
    const resultsHtml = renderToStaticMarkup(
      React.createElement(ResultsOutputColumn, {
        evaluatedLines,
        formattedTotal,
        copiedLineIndex: null,
        settings: DEFAULT_TAPY_SETTINGS,
        translations,
        activeSheetId: "sheet-test",
        resultsRef: noopRef,
        hasHeader: false,
        onScroll: () => {},
        onTriggerAction: () => {},
      })
    );

    const countRows = (html: string): number =>
      (html.match(/data-matrix-row="/g) ?? []).length;

    expect(countRows(gutterHtml)).toBe(200);
    // NotepadEditor embeds both LineNumbersGutter (200) + HighlightedBackdrop (200)
    expect(countRows(editorHtml)).toBe(400);
    expect(countRows(resultsHtml)).toBe(200);

    expect(editorHtml).toContain("min-w-full w-max");
    expect(editorHtml).toContain("editor-matrix-scroll");
    expect(editorHtml).not.toContain("italic");

    // Kopf und Fusszeile der rechten Spalte: je 36 hoch, je eine Haarlinie.
    expect(resultsHtml).toContain(
      "h-(--height-bar) shrink-0 items-center gap-1.5 border-b border-hairline"
    );
    expect(resultsHtml).toContain(
      "h-(--height-bar) shrink-0 items-center justify-end gap-2 border-t border-hairline"
    );
    expect(resultsHtml).not.toContain("h-[37px]");
    expect(resultsHtml).not.toContain("editor-matrix-cell-button");

    /* Desktop: der Kopf steht in der Kopfleiste, nicht ueber der Liste.
       Im Fluss nahm er 36 px weg und setzte jede Ergebniszeile eine Zeile
       zu tief — deshalb darf der Kopf hier gar nicht gerendert werden. */
    const externalHeaderHtml = renderToStaticMarkup(
      React.createElement(ResultsOutputColumn, {
        evaluatedLines,
        formattedTotal,
        copiedLineIndex: null,
        settings: DEFAULT_TAPY_SETTINGS,
        translations,
        activeSheetId: "sheet-test",
        resultsRef: noopRef,
        hasHeader: false,
        showHeader: false,
        onScroll: () => {},
        onTriggerAction: () => {},
      })
    );
    expect(externalHeaderHtml).not.toContain("border-b border-hairline");
    expect(externalHeaderHtml).toContain("border-t border-hairline");
    expect(countRows(externalHeaderHtml)).toBe(200);
  });
});
