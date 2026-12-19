import { Token } from "@/types/tokens";
import type { NumberFormatLocale } from "@/types/formatting";
import {
  categorizeWord,
  CURRENCY_SYMBOL_TO_CODE,
  EXPLICIT_LINE_REFERENCE_PATTERN,
  isAssignmentTargetAhead,
  isCommentLine,
  isOperatorCharacter,
  matchNumberAtStart,
  normalizeOperator,
  skipWhitespaceAndPunctuation,
  WORD_PATTERN,
} from "./lexer-tokens";

export { isCommentLine };

function matchNumberToken(
  remainingText: string,
  currentPosition: number,
  numberFormatLocale: NumberFormatLocale
): Token | null {
  const matchResult = matchNumberAtStart(remainingText, numberFormatLocale);
  if (!matchResult) return null;

  return {
    tokenType: matchResult.isPercentage ? "Percentage" : "Number",
    tokenValue: matchResult.rawValue,
    numericalValue: matchResult.numericalValue,
    startCharacterPosition: currentPosition,
    endCharacterPosition: currentPosition + matchResult.rawValue.length,
  };
}

function matchCurrencySymbolToken(
  char: string,
  currentPosition: number
): Token | null {
  const code = CURRENCY_SYMBOL_TO_CODE[char];
  if (!code) return null;

  return {
    tokenType: "Currency",
    tokenValue: char,
    currencyCode: code,
    startCharacterPosition: currentPosition,
    endCharacterPosition: currentPosition + char.length,
  };
}

function matchLineReferenceToken(
  remainingText: string,
  currentPosition: number
): Token | null {
  const matchResult = EXPLICIT_LINE_REFERENCE_PATTERN.exec(remainingText);
  if (!matchResult) return null;

  const rawValue = matchResult[0];
  return {
    tokenType: "LineReference",
    tokenValue: rawValue,
    startCharacterPosition: currentPosition,
    endCharacterPosition: currentPosition + rawValue.length,
  };
}

function matchWordToken(
  remainingText: string,
  currentPosition: number
): Token | null {
  const matchResult = WORD_PATTERN.exec(remainingText);
  if (!matchResult) return null;

  const rawValue = matchResult[0];
  const isAssignment = isAssignmentTargetAhead(remainingText, rawValue.length);
  const category = categorizeWord(rawValue, isAssignment);

  return {
    tokenType: category.tokenType,
    tokenValue: rawValue,
    currencyCode: category.currencyCode,
    startCharacterPosition: currentPosition,
    endCharacterPosition: currentPosition + rawValue.length,
  };
}

function matchParenthesisToken(
  char: string,
  currentPosition: number
): Token | null {
  if (char === "(" || char === ")") {
    return {
      tokenType: char === "(" ? "ParenthesisOpen" : "ParenthesisClose",
      tokenValue: char,
      startCharacterPosition: currentPosition,
      endCharacterPosition: currentPosition + 1,
    };
  }
  return null;
}

function matchOperatorOrAssignment(
  char: string,
  currentPosition: number
): Token | null {
  if (char === "=") {
    return {
      tokenType: "Assignment",
      tokenValue: "=",
      startCharacterPosition: currentPosition,
      endCharacterPosition: currentPosition + 1,
    };
  }
  if (isOperatorCharacter(char)) {
    return {
      tokenType: "Operator",
      tokenValue: normalizeOperator(char),
      startCharacterPosition: currentPosition,
      endCharacterPosition: currentPosition + 1,
    };
  }
  return null;
}

function findNextToken(
  remainingText: string,
  currentPosition: number,
  numberFormatLocale: NumberFormatLocale
): Token | null {
  const lineReferenceToken = matchLineReferenceToken(
    remainingText,
    currentPosition
  );
  if (lineReferenceToken) return lineReferenceToken;

  const numberToken = matchNumberToken(
    remainingText,
    currentPosition,
    numberFormatLocale
  );
  if (numberToken) return numberToken;

  const char = remainingText[0];
  const currencySymbolToken = matchCurrencySymbolToken(char, currentPosition);
  if (currencySymbolToken) return currencySymbolToken;

  const parenthesisToken = matchParenthesisToken(char, currentPosition);
  if (parenthesisToken) return parenthesisToken;

  const operatorToken = matchOperatorOrAssignment(char, currentPosition);
  if (operatorToken) return operatorToken;

  return matchWordToken(remainingText, currentPosition);
}

export function tokenizeExpressionLine(
  lineText: string,
  numberFormatLocale: NumberFormatLocale = "de-DE"
): Token[] {
  if (isCommentLine(lineText)) return [];

  const tokens: Token[] = [];
  let currentPosition = 0;

  while (currentPosition < lineText.length) {
    const remainingText = lineText.slice(currentPosition);
    const skippedLength = skipWhitespaceAndPunctuation(remainingText);
    if (skippedLength > 0) {
      currentPosition += skippedLength;
      continue;
    }

    const nextToken = findNextToken(
      lineText.slice(currentPosition),
      currentPosition,
      numberFormatLocale
    );
    if (!nextToken) {
      currentPosition++;
      continue;
    }

    tokens.push(nextToken);
    currentPosition = nextToken.endCharacterPosition;
  }

  return tokens;
}
