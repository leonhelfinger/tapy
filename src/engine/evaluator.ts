import { LineCalculationResult } from "@/types/calculation";
import { Token } from "@/types/tokens";
import { CalculationContext, isSumAccumulatorLine } from "./context";
import { CalculationError } from "./errors";
import { formatCalculatedValue } from "./evaluator-formatting";
import { ExpressionParser } from "./evaluator-parser";
import { isCommentLine, tokenizeExpressionLine } from "./lexer";

export { formatCalculatedValue };

interface PreparedTokens {
  readonly assignmentInfo: {
    readonly variableName: string;
  } | null;
  readonly expressionTokens: Token[];
  readonly isSumAccumulator: boolean;
}

const DESCRIPTIVE_LABEL_PATTERN =
  /(?:^|[+*/^×÷–-])\s*[a-zA-ZäöüÄÖÜß][a-zA-ZäöüÄÖÜß0-9\s&_–-]*:\s*/g;

function isAdjacentToNumber(
  tokenIndex: number,
  tokens: ReadonlyArray<Token>
): boolean {
  const previousToken = tokens[tokenIndex - 1];
  if (
    previousToken &&
    (previousToken.tokenType === "Number" ||
      previousToken.tokenType === "Percentage")
  ) {
    return true;
  }
  const nextToken = tokens[tokenIndex + 1];
  if (
    nextToken &&
    (nextToken.tokenType === "Number" || nextToken.tokenType === "Percentage")
  ) {
    return true;
  }
  return false;
}

function isDescriptiveWordLabel(
  tokenIndex: number,
  tokens: ReadonlyArray<Token>
): boolean {
  if (isAdjacentToNumber(tokenIndex, tokens)) return true;

  for (let i = tokenIndex - 1; i >= 0; i--) {
    const t = tokens[i];
    if (t.tokenType === "Percentage" || t.tokenType === "Number") return true;
    if (
      t.tokenType === "Operator" ||
      t.tokenType === "KeywordIn" ||
      t.tokenType === "KeywordOf" ||
      t.tokenType === "Assignment" ||
      t.tokenType === "ParenthesisOpen" ||
      t.tokenType === "ParenthesisClose"
    ) {
      break;
    }
  }
  return false;
}

function filterExpressionTokens(tokens: Token[]): Token[] {
  return tokens.filter((token, index) => {
    if (
      token.tokenType === "KeywordOf" ||
      token.tokenType === "KeywordIn" ||
      token.tokenType === "Currency"
    ) {
      return true;
    }
    if (token.tokenType === "Word") {
      return !isDescriptiveWordLabel(index, tokens);
    }
    return true;
  });
}

function hasMathKeywordsOrOperators(tokens: Token[]): boolean {
  return (
    tokens.some((t) => t.tokenType === "Assignment") ||
    tokens.some((t) => t.tokenType === "Operator") ||
    tokens.some((t) => t.tokenType === "Percentage") ||
    tokens.some((t) => t.tokenType === "KeywordOf") ||
    tokens.some((t) => t.tokenType === "KeywordIn") ||
    tokens.some((t) => t.tokenType === "Currency") ||
    tokens.some((t) => t.tokenType === "LineReference")
  );
}

function hasMathematicalIntent(
  tokens: Token[],
  context: CalculationContext,
  lineIndex: number
): boolean {
  if (tokens.length === 0) return false;
  if (hasMathKeywordsOrOperators(tokens)) return true;
  const hasWords = tokens.some((t) => t.tokenType === "Word");
  if (!hasWords) return true; // Reiner Zahlenwert
  return tokens.some(
    (t) => context.resolveReference(t.tokenValue, lineIndex) !== undefined
  );
}

function stripDescriptiveLabels(text: string): string {
  return text.replace(DESCRIPTIVE_LABEL_PATTERN, (matchedPrefix) => {
    const trimmed = matchedPrefix.trimStart();
    const firstChar = trimmed[0];
    return ["+", "-", "*", "/", "^", "×", "÷"].includes(firstChar)
      ? `${firstChar} `
      : "";
  });
}

/*
 * A numeric separator is not part of Tapy's number grammar. Previously an
 * input such as "1_000+1" was silently read as "1 + 1" once the stray word
 * was filtered as a label. Reject it explicitly once we know the line has
 * mathematical intent instead of returning a plausible wrong value.
 */
function findNumericSeparator(lineText: string): string | null {
  const match = /(?:^|[^A-Za-z0-9_äöüÄÖÜß])(\d[\d.,]*_\d[\d_.,]*)/.exec(
    lineText
  );
  return match ? match[1] : null;
}

/*
 * Dates are not a Tapy value type. Without this guard, ISO-like dates and
 * dotted/slashed date literals fall apart into arithmetic (2026-12-19 became
 * 1995, 19.12.2026 became 19.12). A pure note containing a date has no
 * mathematical intent and stays Empty, so only computed lines are rejected.
 */
function findDateLiteral(lineText: string): string | null {
  const match =
    /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\.\d{1,2}\.\d{2,4}\b|\b\d{1,2}\/\d{1,2}\/\d{4}\b/.exec(
      lineText
    );
  return match ? match[0] : null;
}

function extractAssignmentFromLine(
  lineText: string
): { variableName: string; expressionText: string } | null {
  const equalIndex = lineText.indexOf("=");
  if (equalIndex === -1) return null;
  if (
    lineText[equalIndex + 1] === "=" ||
    (equalIndex > 0 && lineText[equalIndex - 1] === "=")
  ) {
    return null;
  }
  const variablePart = lineText.slice(0, equalIndex).trim();
  const expressionPart = lineText.slice(equalIndex + 1).trim();
  if (variablePart.length === 0 || expressionPart.length === 0) return null;
  // Beschreibende Variablennamen mit Leerzeichen/& bleiben erlaubt;
  // Vergleichszeichen dürfen aber kein Zuweisungsziel sein ("x != 10").
  if (/[!<>]/.test(variablePart)) return null;
  return { variableName: variablePart, expressionText: expressionPart };
}

function prepareTokens(
  lineText: string,
  context: CalculationContext,
  currentLineIndex: number
): PreparedTokens | null {
  if (isCommentLine(lineText)) return null;

  const assignment = extractAssignmentFromLine(lineText);
  const textToEvaluate = assignment
    ? stripDescriptiveLabels(assignment.expressionText)
    : stripDescriptiveLabels(lineText);

  const allTokens = tokenizeExpressionLine(
    textToEvaluate,
    context.getFormattingOptions().numberFormatLocale
  );
  if (!hasMathematicalIntent(allTokens, context, currentLineIndex)) {
    return null;
  }
  const expressionTokens = filterExpressionTokens(allTokens);
  if (expressionTokens.length === 0) return null;

  return {
    assignmentInfo: assignment
      ? { variableName: assignment.variableName }
      : null,
    isSumAccumulator: isSumAccumulatorLine(lineText),
    expressionTokens,
  };
}

function executeEvaluation(
  prepared: PreparedTokens,
  context: CalculationContext,
  currentLineIndex: number
): LineCalculationResult {
  const parser = new ExpressionParser(
    prepared.expressionTokens,
    context,
    currentLineIndex
  );
  const evaluation = parser.parseCompleteExpression();
  const finalNumber = evaluation.isPercentage
    ? evaluation.numericalValue / 100
    : evaluation.numericalValue;

  // Strikte Validierung VOR Kontext-Mutation
  if (!Number.isFinite(finalNumber)) {
    return {
      status: "Error",
      errorMessage: Number.isNaN(finalNumber)
        ? "Ungültige mathematische Operation (NaN)"
        : "Numerischer Überlauf (Unendlich)",
      errorCode: Number.isNaN(finalNumber)
        ? "invalid-operation-nan"
        : "numeric-overflow",
    };
  }

  if (prepared.assignmentInfo) {
    context.setVariable(
      prepared.assignmentInfo.variableName,
      evaluation.numericalValue,
      evaluation.isPercentage,
      evaluation.currencyCode
    );
  }
  context.setLineResult(
    currentLineIndex,
    evaluation.numericalValue,
    evaluation.isPercentage,
    evaluation.currencyCode,
    prepared.isSumAccumulator
  );

  return {
    status: "Success",
    computedValue: finalNumber,
    formattedResultString: formatCalculatedValue(
      finalNumber,
      evaluation.currencyCode,
      context.getFormattingOptions()
    ),
    assignedVariableName: prepared.assignmentInfo?.variableName,
    currencyCode: evaluation.currencyCode,
  };
}

export function evaluateExpressionLine(
  lineText: string,
  context: CalculationContext,
  currentLineIndex: number
): LineCalculationResult {
  if (!isCommentLine(lineText)) {
    const comparison = /(?:!==|!=|==|<=|>=|<>)/.exec(lineText);
    if (comparison) {
      return {
        status: "Error",
        errorMessage: `Unerwartetes Token: ${comparison[0]}`,
        errorCode: "unexpected-token",
        errorParams: { token: comparison[0] },
      };
    }
  }
  const prepared = prepareTokens(lineText, context, currentLineIndex);
  if (!prepared) return { status: "Empty" };

  const numericSeparator = findNumericSeparator(lineText);
  if (numericSeparator) {
    return {
      status: "Error",
      errorMessage: `Unerwartetes Token: ${numericSeparator}`,
      errorCode: "unexpected-token",
      errorParams: { token: numericSeparator },
    };
  }

  const dateLiteral = findDateLiteral(lineText);
  if (dateLiteral) {
    return {
      status: "Error",
      errorMessage: `Unerwartetes Token: ${dateLiteral}`,
      errorCode: "unexpected-token",
      errorParams: { token: dateLiteral },
    };
  }

  try {
    return executeEvaluation(prepared, context, currentLineIndex);
  } catch (evaluationError) {
    if (evaluationError instanceof CalculationError) {
      return {
        status: "Error",
        errorMessage: evaluationError.message,
        errorCode: evaluationError.code,
        errorParams: evaluationError.params,
      };
    }
    const message =
      evaluationError instanceof Error
        ? evaluationError.message
        : "Fehler bei der Berechnung";
    return { status: "Error", errorMessage: message };
  }
}
