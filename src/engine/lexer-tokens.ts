import { TokenType } from "@/types/tokens";
import {
  CURRENCY_SYMBOL_TO_CODE,
  DEFAULT_FALLBACK_RATES_IN_USD,
  KNOWN_CURRENCY_CODES,
} from "@/types/currency";
import type { NumberFormatLocale } from "@/types/formatting";
import { isIso4217CurrencyCode } from "@/types/currency-codes";
import { isRelativeLineReference, isSumAccumulatorReference } from "./context";
import { calculationError } from "./errors";

export const COMMENT_PREFIX_PATTERN = /^(?:\/\/|#|--)/;
export const DEFAULT_NUMBER_FORMAT_LOCALE: NumberFormatLocale = "de-DE";

/*
 * Jede Locale hat eine explizite Grammatik. Die Gruppierungsvariante steht
 * zuerst; erst wenn sie (inklusive Negativ-Lookahead) scheitert, darf der
 * Punkt als Dezimaltrenner gelesen werden. `%` darf durch Leerzeichen getrennt
 * folgen ("10 %"); vorher wurde das Prozentzeichen still verworfen.
 */
const NUMBER_PATTERNS: Readonly<Record<NumberFormatLocale, RegExp>> = {
  "en-US":
    /^(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:[eE][+-]?\d+)?(?!\d)(?:\s*%)?/,
  "de-DE":
    /^(?:\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(?:[eE][+-]?\d+)?(?!\d)(?:\s*%)?/,
  "de-CH":
    /^(?:\d{1,3}(?:['’]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:[eE][+-]?\d+)?(?!\d)(?:\s*%)?/,
};

export const COMMON_LABEL_WORDS: ReadonlySet<string> = new Set([
  "MWST",
  "UST",
  "TAX",
  "VAT",
  "TIP",
  "DISCOUNT",
  "RABATT",
  "BONUS",
  "SKONTO",
  "FEE",
  "GEBÜHR",
  "NETTO",
  "BRUTTO",
]);

export const EXPLICIT_LINE_REFERENCE_PATTERN = /^(?:line|zeile|l)\s*\d+/i;
export const WORD_PATTERN = /^[a-zA-ZäöüÄÖÜß_][a-zA-ZäöüÄÖÜß0-9_]*/;
export const CURRENCY_CODE_PATTERN = /^[A-Z]{3,4}$/;

/** Only currencies with a shipped reference rate are real in Tapy 1.0. */
export const SUPPORTED_CURRENCY_CODES: ReadonlySet<string> = new Set([
  ...Object.keys(DEFAULT_FALLBACK_RATES_IN_USD),
  ...KNOWN_CURRENCY_CODES,
]);

export function isSupportedCurrencyCode(code: string | undefined): boolean {
  return code !== undefined && SUPPORTED_CURRENCY_CODES.has(code.toUpperCase());
}

export type CurrencyCodeStatus = "supported" | "knownWithoutRate" | "unknown";

/**
 * Unterscheidet drei Fälle: Kurs vorhanden, echter ISO-Code ohne ausgelieferten
 * Kurs (TWD, AED, SAR …) und alles andere (Tippfehler wie TIPP, Ticker wie AAPL).
 */
export function classifyCurrencyCode(
  code: string | undefined
): CurrencyCodeStatus {
  if (isSupportedCurrencyCode(code)) return "supported";
  if (isIso4217CurrencyCode(code)) return "knownWithoutRate";
  return "unknown";
}

/**
 * Prüft einen Währungscode aus einem Token und wirft, wenn Tapy dafür keinen
 * Kurs ausliefert. Die Meldungen sind für 1.0 deutsch und hartkodiert, wie der
 * Rest der Engine; eine Lokalisierung ist eine 1.1-Position.
 */
export function assertCurrencyCodeHasRate(
  currencyCode: string | undefined,
  tokenValue: string
): void {
  const status = classifyCurrencyCode(currencyCode);
  if (status === "supported") return;
  if (status === "knownWithoutRate" && currencyCode !== undefined) {
    throw calculationError(
      "currency-without-rate",
      `Kein Kurs für ${currencyCode.toUpperCase()}`,
      { currency: currencyCode.toUpperCase() }
    );
  }
  throw calculationError(
    "unknown-currency",
    `Unbekannte Währung: ${tokenValue}`,
    {
      currency: tokenValue,
    }
  );
}
export const WHITESPACE_OR_PUNCTUATION_PATTERN = /^[\s,;:&]+/;

export function isCommentLine(lineText: string): boolean {
  return COMMENT_PREFIX_PATTERN.test(lineText.trim());
}

export interface NumberMatch {
  readonly rawValue: string;
  readonly numericalValue: number;
  readonly isPercentage: boolean;
}

export function matchNumberAtStart(
  remainingText: string,
  numberFormatLocale: NumberFormatLocale = DEFAULT_NUMBER_FORMAT_LOCALE
): NumberMatch | null {
  const pattern =
    NUMBER_PATTERNS[numberFormatLocale] ??
    NUMBER_PATTERNS[DEFAULT_NUMBER_FORMAT_LOCALE];
  const matchResult = pattern.exec(remainingText);
  if (!matchResult) return null;
  const rawValue = matchResult[0];
  return {
    rawValue,
    numericalValue: parseNormalizedNumber(rawValue, numberFormatLocale),
    isPercentage: /%\s*$/.test(rawValue),
  };
}

export function parseNormalizedNumber(
  numberString: string,
  numberFormatLocale: NumberFormatLocale = DEFAULT_NUMBER_FORMAT_LOCALE
): number {
  const withoutPercent = numberString.replace(/%/g, "").trim();
  // Scientific notation uses the same mantissa grammar as the active locale.
  // Normalize only the mantissa, then append the unmodified exponent so
  // parseFloat can apply it (including signed and very small exponents).
  const exponentIndex = withoutPercent.search(/[eE]/);
  const mantissa =
    exponentIndex === -1
      ? withoutPercent
      : withoutPercent.slice(0, exponentIndex);
  const exponent =
    exponentIndex === -1 ? "" : withoutPercent.slice(exponentIndex);
  let normalizedMantissa: string;
  if (numberFormatLocale === "en-US") {
    normalizedMantissa = mantissa.replace(/,/g, "");
  } else if (numberFormatLocale === "de-CH") {
    normalizedMantissa = mantissa.replace(/['’]/g, "");
  } else if (mantissa.includes(",")) {
    normalizedMantissa = mantissa.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(mantissa)) {
    normalizedMantissa = mantissa.replace(/\./g, "");
  } else {
    normalizedMantissa = mantissa;
  }
  return parseFloat(`${normalizedMantissa}${exponent}`);
}

export function isOperatorCharacter(character: string): boolean {
  return ["+", "-", "*", "/", "^", "×", "÷"].includes(character);
}

export function normalizeOperator(operatorCharacter: string): string {
  if (operatorCharacter === "×") return "*";
  if (operatorCharacter === "÷") return "/";
  return operatorCharacter;
}

export interface WordCategoryResult {
  readonly tokenType: TokenType;
  readonly currencyCode?: string;
}

export function categorizeWord(
  wordText: string,
  isAssignedVariable: boolean
): WordCategoryResult {
  const lowerWord = wordText.toLowerCase();

  if (lowerWord === "in" || lowerWord === "to") {
    return { tokenType: "KeywordIn" };
  }
  if (lowerWord === "of" || lowerWord === "von") {
    return { tokenType: "KeywordOf" };
  }
  if (
    isRelativeLineReference(lowerWord) ||
    isSumAccumulatorReference(wordText)
  ) {
    return { tokenType: "LineReference" };
  }
  if (
    !isAssignedVariable &&
    !COMMON_LABEL_WORDS.has(wordText.toUpperCase()) &&
    (KNOWN_CURRENCY_CODES.has(wordText.toUpperCase()) ||
      CURRENCY_CODE_PATTERN.test(wordText))
  ) {
    return { tokenType: "Currency", currencyCode: wordText.toUpperCase() };
  }
  if (isAssignedVariable) {
    return { tokenType: "Identifier" };
  }
  return { tokenType: "Word" };
}

export function isAssignmentTargetAhead(
  remainingText: string,
  wordLength: number
): boolean {
  const textAfterWord = remainingText.slice(wordLength).trimStart();
  return textAfterWord.startsWith("=");
}

export function skipWhitespaceAndPunctuation(remainingText: string): number {
  const matchResult = WHITESPACE_OR_PUNCTUATION_PATTERN.exec(remainingText);
  return matchResult ? matchResult[0].length : 0;
}

export { CURRENCY_SYMBOL_TO_CODE };
