import { calculationError } from "./errors";
import {
  CurrencyRatesMap,
  DEFAULT_FALLBACK_RATES_IN_USD,
} from "@/types/currency";
import {
  CalculationFormattingOptions,
  DEFAULT_ENGINE_FORMATTING_OPTIONS,
} from "@/types/formatting";

/**
 * Regulärer Ausdruck zur Erkennung expliziter Zeilenreferenzen.
 * Unterstützt Formate wie "line1", "line 1", "zeile2", "zeile 2", "L3".
 */
const EXPLICIT_LINE_REFERENCE_PATTERN = /^(?:line|zeile|l)\s*(\d+)$/i;

export interface ContextVariableValue {
  readonly numericalValue: number;
  readonly isPercentage: boolean;
  readonly currencyCode?: string;
  readonly isAccumulator?: boolean;
}

export interface AccumulatorSumResult {
  readonly sum: number;
  readonly currencyCode?: string;
}

function normalizeIdentifier(identifierName: string): string {
  return identifierName.trim().toLowerCase();
}

export function parseExplicitLineReference(
  referenceString: string
): number | null {
  const matchResult = EXPLICIT_LINE_REFERENCE_PATTERN.exec(
    referenceString.trim()
  );
  if (!matchResult || !matchResult[1]) return null;
  return parseInt(matchResult[1], 10);
}

export function isRelativeLineReference(referenceName: string): boolean {
  const normalizedName = normalizeIdentifier(referenceName);
  return (
    normalizedName === "prev" ||
    normalizedName === "last" ||
    normalizedName === "ans"
  );
}

export function isSumAccumulatorReference(referenceName: string): boolean {
  const normalizedName = normalizeIdentifier(referenceName);
  return normalizedName === "total" || normalizedName === "sum";
}

const LEADING_IDENTIFIER_PATTERN = /^\s*(\p{L}[\p{L}\p{N}_]*)/u;

/**
 * Erkennt Zeilen, die den Summen-Akkumulator ausgeben — "sum", "total",
 * aber auch "sum in EUR" oder "total in USD". Fuer die Fussumme zaehlen
 * diese Zeilen nicht mit: ihr Wert steckt schon in den Zeilen darueber.
 */
export function isSumAccumulatorLine(lineText: string): boolean {
  const matchResult = LEADING_IDENTIFIER_PATTERN.exec(lineText);
  return (
    matchResult !== null && isSumAccumulatorReference(matchResult[1] ?? "")
  );
}

/**
 * Verwaltet Variablen, Zeilenbezüge und Wechselkurstabellen.
 */
export class CalculationContext {
  private readonly variables: Map<string, ContextVariableValue> = new Map();
  private readonly lineResults: Map<number, ContextVariableValue> = new Map();
  private readonly ratesInUsd: Map<string, number> = new Map(
    Object.entries(DEFAULT_FALLBACK_RATES_IN_USD)
  );
  private formattingOptions: CalculationFormattingOptions =
    DEFAULT_ENGINE_FORMATTING_OPTIONS;

  public setFormattingOptions(options: CalculationFormattingOptions): void {
    this.formattingOptions = options;
  }

  public getFormattingOptions(): CalculationFormattingOptions {
    return this.formattingOptions;
  }

  public setExchangeRates(rates: CurrencyRatesMap): void {
    for (const [code, rate] of Object.entries(rates)) {
      this.ratesInUsd.set(code.toUpperCase(), rate);
    }
  }

  public getExchangeRateInUsd(currencyCode: string): number | undefined {
    return this.ratesInUsd.get(currencyCode.toUpperCase());
  }

  public convertCurrency(
    amount: number,
    fromCurrency: string,
    toCurrency: string
  ): number {
    const fromCode = fromCurrency.toUpperCase();
    const toCode = toCurrency.toUpperCase();
    if (fromCode === toCode) return amount;

    const fromRate = this.getExchangeRateInUsd(fromCode);
    const toRate = this.getExchangeRateInUsd(toCode);
    if (!fromRate || !toRate) {
      const missing = !fromRate ? fromCode : toCode;
      throw calculationError(
        "exchange-rate-unavailable",
        `Wechselkurs für ${missing} nicht verfügbar`,
        { currency: missing }
      );
    }
    return (amount * fromRate) / toRate;
  }

  public setVariable(
    variableName: string,
    numericalValue: number,
    isPercentage: boolean = false,
    currencyCode?: string
  ): void {
    const key = normalizeIdentifier(variableName);
    this.variables.set(key, { numericalValue, isPercentage, currencyCode });
  }

  public getVariableValue(
    variableName: string
  ): ContextVariableValue | undefined {
    return this.variables.get(normalizeIdentifier(variableName));
  }

  public getVariable(variableName: string): number | undefined {
    return this.getVariableValue(variableName)?.numericalValue;
  }

  public hasVariable(variableName: string): boolean {
    return this.variables.has(normalizeIdentifier(variableName));
  }

  public setLineResult(
    lineIndex: number,
    numericalValue: number,
    isPercentage: boolean = false,
    currencyCode?: string,
    isAccumulator: boolean = false
  ): void {
    this.lineResults.set(lineIndex, {
      numericalValue,
      isPercentage,
      currencyCode,
      isAccumulator,
    });
  }

  public getLineResultValue(
    lineIndex: number
  ): ContextVariableValue | undefined {
    return this.lineResults.get(lineIndex);
  }

  public getLineResult(lineIndex: number): number | undefined {
    return this.getLineResultValue(lineIndex)?.numericalValue;
  }

  public getPreviousLineResultValue(
    currentLineIndex: number
  ): ContextVariableValue | undefined {
    for (let index = currentLineIndex - 1; index >= 1; index--) {
      const stored = this.lineResults.get(index);
      if (stored !== undefined) return stored;
    }
    return undefined;
  }

  public getSumOfPreviousLines(currentLineIndex: number): AccumulatorSumResult {
    let accumulatedSum = 0;
    let leadCurrency: string | undefined;

    for (let lineIndex = 1; lineIndex < currentLineIndex; lineIndex++) {
      const lineValue = this.lineResults.get(lineIndex);
      if (!lineValue || lineValue.isPercentage || lineValue.isAccumulator) {
        continue;
      }

      if (!leadCurrency && lineValue.currencyCode) {
        leadCurrency = lineValue.currencyCode;
      }

      let convertedValue = lineValue.numericalValue;
      if (
        leadCurrency &&
        lineValue.currencyCode &&
        lineValue.currencyCode !== leadCurrency
      ) {
        convertedValue = this.convertCurrency(
          lineValue.numericalValue,
          lineValue.currencyCode,
          leadCurrency
        );
      }
      accumulatedSum += convertedValue;
    }

    return { sum: accumulatedSum, currencyCode: leadCurrency };
  }

  public resolveReferenceValue(
    referenceName: string,
    currentLineIndex: number
  ): ContextVariableValue | undefined {
    if (this.hasVariable(referenceName)) {
      return this.getVariableValue(referenceName);
    }
    const lineIndex = parseExplicitLineReference(referenceName);
    if (lineIndex !== null) {
      const stored = this.getLineResultValue(lineIndex);
      if (stored !== undefined) return stored;
      if (lineIndex >= currentLineIndex) {
        throw calculationError(
          "circular-line-reference",
          `Zirkuläre oder Vorwärtsreferenz auf Zeile ${lineIndex} nicht erlaubt`,
          { line: lineIndex }
        );
      }
      throw calculationError(
        "missing-line-reference",
        `Zeile ${lineIndex} existiert nicht oder liefert kein Ergebnis`,
        { line: lineIndex }
      );
    }
    if (isRelativeLineReference(referenceName)) {
      const stored = this.getPreviousLineResultValue(currentLineIndex);
      if (!stored) {
        throw calculationError(
          "no-previous-result",
          "Keine vorherige Ergebniszeile gefunden"
        );
      }
      return stored;
    }
    if (isSumAccumulatorReference(referenceName)) {
      const { sum, currencyCode } =
        this.getSumOfPreviousLines(currentLineIndex);
      return { numericalValue: sum, isPercentage: false, currencyCode };
    }
    return undefined;
  }

  public resolveReference(
    referenceName: string,
    currentLineIndex: number
  ): number | undefined {
    try {
      return this.resolveReferenceValue(referenceName, currentLineIndex)
        ?.numericalValue;
    } catch {
      return undefined;
    }
  }
}
