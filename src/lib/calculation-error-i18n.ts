import type { TranslationDictionary } from "@/lib/i18n";
import type {
  CalculationErrorCode,
  FailedCalculation,
} from "@/types/calculation";

const ERROR_KEY_BY_CODE: Record<
  CalculationErrorCode,
  keyof TranslationDictionary
> = {
  "unknown-variable": "calcErrorUnknownVariable",
  "unexpected-end": "calcErrorUnexpectedEnd",
  "missing-closing-parenthesis": "calcErrorMissingClosingParenthesis",
  "missing-target-currency": "calcErrorMissingTargetCurrency",
  "unexpected-token": "calcErrorUnexpectedToken",
  "unexpected-token-at-end": "calcErrorUnexpectedTokenAtEnd",
  "division-by-zero": "calcErrorDivisionByZero",
  "unknown-operator": "calcErrorUnknownOperator",
  "invalid-percentage-operation": "calcErrorInvalidPercentageOperation",
  "unknown-currency": "calcErrorUnknownCurrency",
  "currency-without-rate": "calcErrorCurrencyWithoutRate",
  "exchange-rate-unavailable": "calcErrorExchangeRateUnavailable",
  "circular-line-reference": "calcErrorCircularLineReference",
  "missing-line-reference": "calcErrorMissingLineReference",
  "no-previous-result": "calcErrorNoPreviousResult",
  "invalid-operation-nan": "calcErrorInvalidOperationNan",
  "numeric-overflow": "calcErrorNumericOverflow",
};

/** Lokalisiert einen Engine-Fehler anhand seines stabilen Codes. */
export function localizeCalculationError(
  error: Pick<FailedCalculation, "errorCode" | "errorParams" | "errorMessage">,
  translations: TranslationDictionary
): string {
  if (!error.errorCode) return error.errorMessage;
  const template = translations[ERROR_KEY_BY_CODE[error.errorCode]];
  if (typeof template !== "string" || template.length === 0) {
    return error.errorMessage;
  }
  return template.replace(
    /\{([a-zA-Z0-9_]+)\}/g,
    (placeholder, name: string) => {
      const value = error.errorParams?.[name];
      return value === undefined ? placeholder : String(value);
    }
  );
}
