import { isCommentLine, tokenizeExpressionLine } from "@/engine/lexer";
import { SyntaxColorId, SyntaxColorsSettings } from "@/lib/settings-store";
import type { NumberFormatLocale } from "@/types/formatting";
import { Token } from "@/types/tokens";

export type HighlightCategory = keyof SyntaxColorsSettings | "plain";

export interface HighlightSegment {
  readonly text: string;
  readonly category: HighlightCategory;
  readonly isItalic?: boolean;
}

export const SYNTAX_COLOR_TEXT_CLASS: Readonly<Record<SyntaxColorId, string>> =
  {
    standard: "text-foreground",
    muted: "text-muted-foreground",
    blue: "text-icon-blue",
    green: "text-icon-green",
    pink: "text-icon-pink",
    purple: "text-icon-purple",
    orange: "text-icon-orange",
    teal: "text-icon-teal",
    red: "text-icon-red",
    yellow: "text-icon-yellow",
    indigo: "text-icon-indigo",
    gray: "text-icon-gray",
  };

export const SYNTAX_COLOR_SWATCH_CLASS: Readonly<
  Record<SyntaxColorId, string>
> = {
  standard: "bg-foreground",
  muted: "bg-muted-foreground",
  blue: "bg-icon-blue",
  green: "bg-icon-green",
  pink: "bg-icon-pink",
  purple: "bg-icon-purple",
  orange: "bg-icon-orange",
  teal: "bg-icon-teal",
  red: "bg-icon-red",
  yellow: "bg-icon-yellow",
  indigo: "bg-icon-indigo",
  gray: "bg-icon-gray",
};

const KNOWN_UNIT_WORDS: ReadonlySet<string> = new Set([
  "km",
  "m",
  "cm",
  "mm",
  "mi",
  "miles",
  "ft",
  "kg",
  "g",
  "mg",
  "lb",
  "lbs",
  "oz",
  "l",
  "ml",
  "h",
  "hr",
  "hrs",
  "min",
  "mins",
  "sec",
  "secs",
  "s",
  "ms",
  "d",
  "day",
  "days",
  "week",
  "weeks",
  "month",
  "months",
  "yr",
  "year",
  "years",
  "kb",
  "mb",
  "gb",
  "tb",
]);

/**
 * Erkennt einen Doppelpunkt direkt oder nach weiteren Label-Wörtern/Ampersands (Label-Suffix).
 * Positiv-Beispiele: ": 850", " & Internet: 65"
 * Negativ-Beispiele: " = 850", " + 170"
 */
const LEADING_COLON_PATTERN = /^[a-zA-ZäöüÄÖÜß\s&_–-]*:/;

function isInlineMultiplicationX(
  token: Token,
  previousToken: Token | undefined
): boolean {
  if (token.tokenType !== "Word" || token.tokenValue.toLowerCase() !== "x") {
    return false;
  }
  if (!previousToken) return false;
  return (
    previousToken.tokenType === "Number" ||
    previousToken.tokenType === "Percentage" ||
    previousToken.tokenType === "Currency" ||
    previousToken.tokenType === "Word" ||
    previousToken.tokenType === "Identifier"
  );
}

function classifySingleToken(
  token: Token,
  previousToken: Token | undefined,
  textAfterToken: string
): HighlightCategory {
  if (token.tokenType === "Number" || token.tokenType === "Percentage") {
    return "numbers";
  }
  if (token.tokenType === "Currency") {
    return "units";
  }
  if (
    token.tokenType === "Operator" ||
    token.tokenType === "Assignment" ||
    token.tokenType === "ParenthesisOpen" ||
    token.tokenType === "ParenthesisClose" ||
    token.tokenType === "KeywordIn" ||
    token.tokenType === "KeywordOf"
  ) {
    return "operators";
  }
  if (isInlineMultiplicationX(token, previousToken)) {
    return "operators";
  }
  if (token.tokenType === "Word") {
    if (LEADING_COLON_PATTERN.test(textAfterToken)) return "comments";
    if (KNOWN_UNIT_WORDS.has(token.tokenValue.toLowerCase())) return "units";
  }
  return "variables";
}

/**
 * Zerlegt eine einzelne Textzeile mithilfe des Lexers in farblich typisierte Segmente.
 */
export function segmentLineForHighlighting(
  lineText: string,
  numberFormatLocale: NumberFormatLocale = "de-DE"
): HighlightSegment[] {
  if (lineText.length === 0) return [];
  if (isCommentLine(lineText)) {
    return [{ text: lineText, category: "comments", isItalic: true }];
  }
  const tokens = tokenizeExpressionLine(lineText, numberFormatLocale);
  if (tokens.length === 0) {
    return [{ text: lineText, category: "plain" }];
  }
  const segments: HighlightSegment[] = [];
  let cursor = 0;
  tokens.forEach((token, idx) => {
    if (token.startCharacterPosition > cursor) {
      const gapText = lineText.slice(cursor, token.startCharacterPosition);
      segments.push({ text: gapText, category: "plain" });
    }
    const rawSlice = lineText.slice(
      token.startCharacterPosition,
      token.endCharacterPosition
    );
    const textAfter = lineText.slice(token.endCharacterPosition);
    const category = classifySingleToken(token, tokens[idx - 1], textAfter);
    segments.push({ text: rawSlice, category });
    cursor = token.endCharacterPosition;
  });
  if (cursor < lineText.length) {
    segments.push({ text: lineText.slice(cursor), category: "plain" });
  }
  return segments;
}

/**
 * Liefert die semantische Farbklasse ohne kursive Glyphenneigung (font-style: normal),
 * damit die Zeichenbreite (ch) im Syntax-Overlay 1:1 mit dem Caret im <textarea> übereinstimmt.
 */
export function getSegmentColorClass(
  segment: HighlightSegment,
  syntaxColors: SyntaxColorsSettings
): string {
  if (segment.category === "plain") return "text-foreground";
  const colorId = syntaxColors[segment.category];
  return SYNTAX_COLOR_TEXT_CLASS[colorId];
}
