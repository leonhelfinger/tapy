import { Token } from "@/types/tokens";
import { CalculationContext } from "./context";
import { assertCurrencyCodeHasRate } from "./lexer-tokens";
import { EvaluatedOperand, evaluateBinaryStep } from "./evaluator-binary";
import { calculationError } from "./errors";

export const PRECEDENCE_ADD_SUB = 10;
/* `in`/`to` teilt die additive Ebene, wird aber als Postfix nur mit dem
   Zielwährungs-Atom geparst. So bleibt `1200 EUR + 19% in USD` korrekt
   (Prozent vor Konvertierung), und `100 EUR in USD + 100 USD` wendet die
   Addition auf das konvertierte Ergebnis an. */
export const PRECEDENCE_CONVERSION = PRECEDENCE_ADD_SUB;
export const PRECEDENCE_MUL_DIV = 20;
export const PRECEDENCE_PERCENT_OF = 30;
export const PRECEDENCE_EXPONENT = 40;

export function getOperatorPrecedence(token: Token): number {
  if (token.tokenType === "KeywordIn") return PRECEDENCE_CONVERSION;
  if (token.tokenType === "KeywordOf") return PRECEDENCE_PERCENT_OF;
  if (token.tokenType !== "Operator") return 0;
  if (token.tokenValue === "^") return PRECEDENCE_EXPONENT;
  if (token.tokenValue === "*" || token.tokenValue === "/") {
    return PRECEDENCE_MUL_DIV;
  }
  if (token.tokenValue === "+" || token.tokenValue === "-") {
    return PRECEDENCE_ADD_SUB;
  }
  return 0;
}

export function resolveTokenOperand(
  token: Token,
  context: CalculationContext,
  currentLineIndex: number
): EvaluatedOperand {
  const resolved = context.resolveReferenceValue(
    token.tokenValue,
    currentLineIndex
  );
  if (resolved === undefined) {
    throw calculationError(
      "unknown-variable",
      `Unbekannte Variable oder Zeilenreferenz: ${token.tokenValue}`,
      { name: token.tokenValue }
    );
  }
  return {
    numericalValue: resolved.numericalValue,
    isPercentage: resolved.isPercentage,
    currencyCode: resolved.currencyCode,
  };
}

export function parseNumericToken(
  token: Token,
  trailingCurrency?: Token
): EvaluatedOperand {
  return {
    numericalValue: token.numericalValue ?? 0,
    isPercentage: token.tokenType === "Percentage",
    currencyCode: trailingCurrency?.currencyCode,
  };
}

export class ExpressionParser {
  private tokenIndex: number = 0;

  constructor(
    private readonly tokens: ReadonlyArray<Token>,
    private readonly context: CalculationContext,
    private readonly currentLineIndex: number
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.tokenIndex];
  }

  private consume(): Token {
    const currentToken = this.tokens[this.tokenIndex];
    if (!currentToken)
      throw calculationError(
        "unexpected-end",
        "Unerwartetes Ende des Ausdrucks"
      );
    this.tokenIndex++;
    return currentToken;
  }

  private parseExponentChain(): EvaluatedOperand {
    const base = this.parsePrimary();
    const nextToken = this.peek();
    if (
      nextToken &&
      nextToken.tokenType === "Operator" &&
      nextToken.tokenValue === "^"
    ) {
      this.consume();
      // Rechtsassoziativ und stärker als ein führendes Minus:
      // 2^3^2 = 2^(3^2), -2^2 = -(2^2), 2^-2 = 2^(-2).
      const exponent = this.parseUnary();
      return evaluateBinaryStep("^", base, exponent, this.context);
    }
    return base;
  }

  private parseUnary(): EvaluatedOperand {
    const nextToken = this.peek();
    if (nextToken && nextToken.tokenType === "Operator") {
      if (nextToken.tokenValue === "-") {
        this.consume();
        const operand = this.parseUnary();
        return {
          numericalValue: -operand.numericalValue,
          isPercentage: operand.isPercentage,
          currencyCode: operand.currencyCode,
        };
      }
      if (nextToken.tokenValue === "+") {
        this.consume();
        return this.parseUnary();
      }
    }
    return this.parseExponentChain();
  }

  private parseParentheses(): EvaluatedOperand {
    this.consume(); // "("
    const innerResult = this.parseClimbing(0);
    const nextToken = this.peek();
    if (!nextToken || nextToken.tokenType !== "ParenthesisClose") {
      throw calculationError(
        "missing-closing-parenthesis",
        "Schließende Klammer ')' fehlt"
      );
    }
    this.consume();
    return innerResult;
  }

  private parseCurrencyAtom(): EvaluatedOperand {
    const currencyToken = this.consume();
    assertCurrencyCodeHasRate(
      currencyToken.currencyCode,
      currencyToken.tokenValue
    );
    const next = this.peek();
    if (next && next.tokenType === "Number") {
      this.consume();
      return {
        numericalValue: next.numericalValue ?? 0,
        isPercentage: false,
        currencyCode: currencyToken.currencyCode,
      };
    }
    return {
      numericalValue: 1,
      isPercentage: false,
      currencyCode: currencyToken.currencyCode,
    };
  }

  private parseConversionTarget(): EvaluatedOperand {
    const nextToken = this.peek();
    if (!nextToken)
      throw calculationError(
        "unexpected-end",
        "Unerwartetes Ende des Ausdrucks"
      );
    const target = this.parsePrimary();
    if (!target.currencyCode) {
      throw calculationError(
        "missing-target-currency",
        "Zielwährung für Umrechnung fehlt"
      );
    }
    return target;
  }

  private parseNumberAtom(): EvaluatedOperand {
    const numberToken = this.consume();
    const next = this.peek();
    const trailingCurrency =
      next?.tokenType === "Currency" ? this.consume() : undefined;
    if (trailingCurrency) {
      // Nachgestellte Codes ("1 AAPL") liefen vorher ungeprüft durch und
      // lieferten einen Wert für eine Währung, die Tapy nicht kennt.
      assertCurrencyCodeHasRate(
        trailingCurrency.currencyCode,
        trailingCurrency.tokenValue
      );
    }
    return parseNumericToken(numberToken, trailingCurrency);
  }

  private parsePrimary(): EvaluatedOperand {
    const currentToken = this.peek();
    if (!currentToken)
      throw calculationError(
        "unexpected-end",
        "Unerwartetes Ende des Ausdrucks"
      );
    if (currentToken.tokenType === "ParenthesisOpen") {
      return this.parseParentheses();
    }
    if (currentToken.tokenType === "Currency") {
      return this.parseCurrencyAtom();
    }
    if (
      currentToken.tokenType === "Number" ||
      currentToken.tokenType === "Percentage"
    ) {
      return this.parseNumberAtom();
    }
    if (
      currentToken.tokenType === "Identifier" ||
      currentToken.tokenType === "LineReference" ||
      currentToken.tokenType === "Word"
    ) {
      this.consume();
      return resolveTokenOperand(
        currentToken,
        this.context,
        this.currentLineIndex
      );
    }
    throw calculationError(
      "unexpected-token",
      `Unerwartetes Token: ${currentToken.tokenValue}`,
      { token: currentToken.tokenValue }
    );
  }

  public parseClimbing(minPrecedence: number): EvaluatedOperand {
    let leftOperand = this.parseUnary();

    while (this.tokenIndex < this.tokens.length) {
      const nextToken = this.peek();
      if (!nextToken) break;

      const precedence = getOperatorPrecedence(nextToken);
      if (precedence <= minPrecedence) break;

      const operatorToken = this.consume();
      const rightOperand =
        operatorToken.tokenType === "KeywordIn"
          ? this.parseConversionTarget()
          : this.parseClimbing(precedence);
      leftOperand = evaluateBinaryStep(
        operatorToken.tokenValue,
        leftOperand,
        rightOperand,
        this.context
      );
    }

    return leftOperand;
  }

  /**
   * Wertet den gesamten Ausdruck aus und stellt sicher, dass am Ende keine unverbrauchten Rest-Tokens verbleiben.
   * Geklammerte Unterausdrücke werden geschützt, da parseClimbing(0) innerhalb von Klammern nicht diese Root-Prüfung ausführt.
   */
  public parseCompleteExpression(): EvaluatedOperand {
    const result = this.parseClimbing(0);
    if (this.tokenIndex < this.tokens.length) {
      const unexpected = this.tokens[this.tokenIndex];
      throw calculationError(
        "unexpected-token-at-end",
        `Unerwartetes Token am Zeilenende: "${unexpected.tokenValue}"`,
        { token: unexpected.tokenValue }
      );
    }
    return result;
  }
}
