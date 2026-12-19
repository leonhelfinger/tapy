/**
 * Erfolgreiches Ergebnis einer Zeilenberechnung.
 */
export interface SuccessfulCalculation {
  readonly status: "Success";
  readonly computedValue: number;
  readonly formattedResultString: string;
  readonly assignedVariableName?: string;
  readonly currencyCode?: string;
}

/**
 * Zeile ohne mathematische Bedeutung (z. B. leere Zeile oder Notizen).
 */
export interface EmptyCalculation {
  readonly status: "Empty";
}

export type CalculationErrorCode =
  | "unknown-variable"
  | "unexpected-end"
  | "missing-closing-parenthesis"
  | "missing-target-currency"
  | "unexpected-token"
  | "unexpected-token-at-end"
  | "division-by-zero"
  | "unknown-operator"
  | "invalid-percentage-operation"
  | "unknown-currency"
  | "currency-without-rate"
  | "exchange-rate-unavailable"
  | "circular-line-reference"
  | "missing-line-reference"
  | "no-previous-result"
  | "invalid-operation-nan"
  | "numeric-overflow";

export type CalculationErrorParams = Readonly<Record<string, string | number>>;

/**
 * Fehler bei der Auswertung einer mathematischen Zeile.
 * `errorMessage` bleibt der deutsche Fallback; die UI lokalisiert über
 * `errorCode`/`errorParams`.
 */
export interface FailedCalculation {
  readonly status: "Error";
  readonly errorMessage: string;
  readonly errorCode?: CalculationErrorCode;
  readonly errorParams?: CalculationErrorParams;
  readonly errorCharacterPosition?: number;
}

/**
 * Union aller möglichen Zeilenergebnisse.
 */
export type LineCalculationResult =
  SuccessfulCalculation | EmptyCalculation | FailedCalculation;

/**
 * Vollständiges Zustandsobjekt einer ausgewerteten Zeile.
 */
export interface EvaluatedLine {
  readonly lineIndex: number;
  readonly rawText: string;
  readonly calculationResult: LineCalculationResult;
}
