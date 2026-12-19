import {
  CODE_TO_CURRENCY_SYMBOL,
  CalculationFormattingOptions,
  DEFAULT_ENGINE_FORMATTING_OPTIONS,
} from "@/types/formatting";

export const ENGINE_CALCULATION_PRECISION = 10;

/**
 * Rundet einen Zahlenwert symmetrisch mit Epsilon-Schutz, um IEEE-754 Fließkommadifferenzen zu vermeiden.
 */
export function roundToDecimalPlaces(value: number, decimals: number): number {
  const safeDecimals = Math.max(
    0,
    Math.min(ENGINE_CALCULATION_PRECISION, Math.trunc(decimals))
  );
  const factor = Math.pow(10, safeDecimals);
  const offset = value < 0 ? -Number.EPSILON : Number.EPSILON;
  const scaled = (value + offset) * factor;
  // Sehr große finite Werte würden beim Skalieren zu Infinity und landeten
  // als "∞" in der Ausgabe; sie brauchen ohnehin keine Rundung.
  if (!Number.isFinite(scaled)) return value;
  return Math.round(scaled) / factor;
}

const COMPACT_MAGNITUDE_TIERS: ReadonlyArray<{
  readonly divisor: number;
  readonly suffix: string;
}> = [
  { divisor: 1_000_000_000, suffix: "B" },
  { divisor: 1_000_000, suffix: "M" },
  { divisor: 1_000, suffix: "k" },
];

export function formatCompactMagnitude(
  value: number,
  options: CalculationFormattingOptions
): string | null {
  const absValue = Math.abs(value);
  if (!options.notationForLargeNumbers || absValue < 1_000) return null;
  const matched = COMPACT_MAGNITUDE_TIERS.find(
    (tier) => absValue >= tier.divisor
  );
  if (!matched) return null;
  const maxDecimals = options.decimalPlaces ?? 2;
  const scaled = roundToDecimalPlaces(value / matched.divisor, maxDecimals);
  const formatted = scaled.toLocaleString(options.numberFormatLocale, {
    useGrouping: options.thousandsSeparator,
    maximumFractionDigits: maxDecimals,
  });
  return `${formatted}${matched.suffix}`;
}

export function attachCurrencyAffix(
  formattedNumber: string,
  currencyCode: string | undefined,
  useCurrencySymbols: boolean
): string {
  if (!currencyCode) return formattedNumber;
  if (useCurrencySymbols) {
    const symbol = CODE_TO_CURRENCY_SYMBOL[currencyCode.toUpperCase()];
    if (symbol) return `${symbol} ${formattedNumber}`;
  }
  return `${formattedNumber} ${currencyCode}`;
}

/**
 * Formatiert einen berechneten Zahlenwert lesbar für die Ausgabe (inkl. Währung und Tausendertrennzeichen).
 */
export function formatCalculatedValue(
  numericalValue: number,
  currencyCode?: string,
  options: CalculationFormattingOptions = DEFAULT_ENGINE_FORMATTING_OPTIONS
): string {
  if (!Number.isFinite(numericalValue)) return "Error";
  const cleanZero = Object.is(numericalValue, -0) ? 0 : numericalValue;
  const compactString = formatCompactMagnitude(cleanZero, options);
  if (compactString !== null) {
    return attachCurrencyAffix(
      compactString,
      currencyCode,
      options.useCurrencySymbols
    );
  }
  const maxDecimals = options.decimalPlaces ?? (currencyCode ? 2 : 4);
  const rounded = roundToDecimalPlaces(cleanZero, maxDecimals);
  const formatted = rounded.toLocaleString(options.numberFormatLocale, {
    useGrouping: options.thousandsSeparator,
    minimumFractionDigits: options.showTrailingZeros ? maxDecimals : 0,
    maximumFractionDigits: maxDecimals,
  });
  return attachCurrencyAffix(
    formatted,
    currencyCode,
    options.useCurrencySymbols
  );
}
