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

/**
 * Fehler bei der Auswertung einer mathematischen Zeile.
 */
export interface FailedCalculation {
  readonly status: "Error";
  readonly errorMessage: string;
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
