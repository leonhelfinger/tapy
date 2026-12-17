import { EvaluatedLine } from "@/types/calculation";
import { CalculationContext } from "./context";
import { evaluateExpressionLine } from "./evaluator";

export { CalculationContext } from "./context";
export type { ContextVariableValue, AccumulatorSumResult } from "./context";
export { evaluateExpressionLine, formatCalculatedValue } from "./evaluator";
export {
  roundToDecimalPlaces,
  ENGINE_CALCULATION_PRECISION,
} from "./evaluator-formatting";
export { tokenizeExpressionLine, isCommentLine } from "./lexer";
export * from "@/types/calculation";
export * from "@/types/tokens";
export * from "@/types/currency";
export * from "@/types/formatting";

/**
 * Erstellt eine einzelne ausgewertete Zeilenstruktur.
 */
function createEvaluatedLine(
  lineText: string,
  lineIndex: number,
  context: CalculationContext
): EvaluatedLine {
  const calculationResult = evaluateExpressionLine(
    lineText,
    context,
    lineIndex
  );
  return {
    lineIndex,
    rawText: lineText,
    calculationResult,
  };
}

/**
 * Öffentliche Schnittstelle: Wertet ein gesamtes Notizblatt zeilenweise aus.
 * @param lines Array von Textzeilen des Notizblocks
 * @param initialContext Optionaler vorkonfigurierter Rechenkontext
 * @returns Array mit den Ergebnissen jeder einzelnen Zeile
 */
export function evaluateSheet(
  lines: string[],
  initialContext?: CalculationContext
): EvaluatedLine[] {
  const calculationContext = initialContext ?? new CalculationContext();

  return lines.map((lineText, zeroBasedIndex) => {
    const oneBasedLineIndex = zeroBasedIndex + 1;
    return createEvaluatedLine(lineText, oneBasedLineIndex, calculationContext);
  });
}
