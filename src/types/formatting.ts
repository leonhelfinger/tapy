export type NumberFormatLocale = "de-DE" | "en-US" | "de-CH";

/**
 * Konfigurationsoptionen für die Zahlen- und Währungsformatierung in der Engine.
 */
export interface CalculationFormattingOptions {
  readonly decimalPlaces?: number;
  readonly thousandsSeparator: boolean;
  readonly notationForLargeNumbers: boolean;
  readonly useCurrencySymbols: boolean;
  readonly showTrailingZeros: boolean;
  readonly numberFormatLocale: NumberFormatLocale;
}

/**
 * Standard-Formatierung der Engine (bewahrt 100 % Abwärtskompatibilität für Tests).
 */
export const DEFAULT_ENGINE_FORMATTING_OPTIONS: CalculationFormattingOptions = {
  decimalPlaces: undefined,
  thousandsSeparator: true,
  notationForLargeNumbers: false,
  useCurrencySymbols: false,
  showTrailingZeros: false,
  numberFormatLocale: "de-DE",
};

/**
 * Zuordnung von ISO-/Krypto-Codes zu vorangestellten Währungssymbolen.
 */
export const CODE_TO_CURRENCY_SYMBOL: Readonly<Record<string, string>> = {
  USD: "$",
  EUR: "€",
  GBP: "£",
  JPY: "¥",
  BTC: "₿",
  ETH: "Ξ",
  CHF: "CHF",
};
