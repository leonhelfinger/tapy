import { CalculationContext } from "./context";
import { calculationError } from "./errors";
import {
  ENGINE_CALCULATION_PRECISION,
  roundToDecimalPlaces,
} from "./evaluator-formatting";

export interface EvaluatedOperand {
  readonly numericalValue: number;
  readonly isPercentage: boolean;
  readonly currencyCode?: string;
}

/**
 * Führt grundlegende Rechenoperationen zweier Zahlen aus.
 */
export function computeArithmetic(
  operator: string,
  left: number,
  right: number
): number {
  switch (operator) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "*":
      return left * right;
    case "/":
      if (right === 0)
        throw calculationError(
          "division-by-zero",
          "Division durch 0 nicht erlaubt"
        );
      return left / right;
    case "^":
      return Math.pow(left, right);
    default:
      throw calculationError(
        "unknown-operator",
        `Unbekannter Operator: ${operator}`,
        {
          operator,
        }
      );
  }
}

/**
 * Führt prozentuale Additionen, Subtraktionen und Multiplikationen aus.
 */
export function computePercentageStep(
  operator: string,
  baseValue: number,
  percentValue: number
): number {
  const absolutePercentage = roundToDecimalPlaces(
    baseValue * (percentValue / 100),
    ENGINE_CALCULATION_PRECISION
  );
  switch (operator) {
    case "+":
      return roundToDecimalPlaces(
        baseValue + absolutePercentage,
        ENGINE_CALCULATION_PRECISION
      );
    case "-":
      return roundToDecimalPlaces(
        baseValue - absolutePercentage,
        ENGINE_CALCULATION_PRECISION
      );
    case "*":
      return absolutePercentage;
    case "/":
      if (percentValue === 0)
        throw calculationError(
          "division-by-zero",
          "Division durch 0 nicht erlaubt"
        );
      return roundToDecimalPlaces(
        baseValue / (percentValue / 100),
        ENGINE_CALCULATION_PRECISION
      );
    default:
      throw calculationError(
        "invalid-percentage-operation",
        `Ungültige Prozentoperation: ${operator}`,
        { operator }
      );
  }
}

/**
 * Berechnet Währungskonvertierungen ("in" oder "to").
 */
export function evaluateConversionStep(
  left: EvaluatedOperand,
  right: EvaluatedOperand,
  context: CalculationContext
): EvaluatedOperand {
  const targetCode = right.currencyCode;
  if (!targetCode)
    throw calculationError(
      "missing-target-currency",
      "Zielwährung für Umrechnung fehlt"
    );
  const sourceCode = left.currencyCode ?? "EUR";
  const converted = context.convertCurrency(
    left.numericalValue,
    sourceCode,
    targetCode
  );
  return {
    numericalValue: roundToDecimalPlaces(
      converted,
      ENGINE_CALCULATION_PRECISION
    ),
    isPercentage: false,
    currencyCode: targetCode,
  };
}

/**
 * Berechnet Additionen und Subtraktionen mit optionaler Währungskonvertierung.
 */
export function evaluateAdditionOrSubtraction(
  operator: string,
  left: EvaluatedOperand,
  right: EvaluatedOperand,
  context: CalculationContext
): EvaluatedOperand {
  if (right.isPercentage) {
    const val = computePercentageStep(
      operator,
      left.numericalValue,
      right.numericalValue
    );
    return {
      numericalValue: val,
      isPercentage: false,
      currencyCode: left.currencyCode,
    };
  }
  let rightNumber = right.numericalValue;
  if (
    left.currencyCode &&
    right.currencyCode &&
    left.currencyCode !== right.currencyCode
  ) {
    rightNumber = context.convertCurrency(
      right.numericalValue,
      right.currencyCode,
      left.currencyCode
    );
  }
  const leftNum = left.isPercentage
    ? left.numericalValue / 100
    : left.numericalValue;
  const result = roundToDecimalPlaces(
    computeArithmetic(operator, leftNum, rightNumber),
    ENGINE_CALCULATION_PRECISION
  );
  const currencyCode = left.currencyCode ?? right.currencyCode;
  return { numericalValue: result, isPercentage: false, currencyCode };
}

/**
 * Berechnet Multiplikation und Division mit Währungsübertrag.
 */
export function evaluateMultiplicationOrDivision(
  operator: string,
  left: EvaluatedOperand,
  right: EvaluatedOperand
): EvaluatedOperand {
  if (right.isPercentage) {
    const val = computePercentageStep(
      operator,
      left.numericalValue,
      right.numericalValue
    );
    return {
      numericalValue: val,
      isPercentage: false,
      currencyCode: left.currencyCode,
    };
  }
  const leftNum = left.isPercentage
    ? left.numericalValue / 100
    : left.numericalValue;
  const result = computeArithmetic(operator, leftNum, right.numericalValue);
  const currencyCode = left.currencyCode ?? right.currencyCode;
  return { numericalValue: result, isPercentage: false, currencyCode };
}

/**
 * Kombiniert zwei Operanden unter Berücksichtigung von Währungen, Prozentwerten und Operatoren.
 */
export function evaluateBinaryStep(
  operator: string,
  left: EvaluatedOperand,
  right: EvaluatedOperand,
  context: CalculationContext
): EvaluatedOperand {
  if (operator === "in" || operator === "to") {
    return evaluateConversionStep(left, right, context);
  }
  if (operator === "of" || operator === "von") {
    const fraction = left.isPercentage
      ? left.numericalValue / 100
      : left.numericalValue;
    return {
      numericalValue: fraction * right.numericalValue,
      isPercentage: false,
      currencyCode: right.currencyCode,
    };
  }
  if (operator === "+" || operator === "-") {
    return evaluateAdditionOrSubtraction(operator, left, right, context);
  }
  return evaluateMultiplicationOrDivision(operator, left, right);
}
