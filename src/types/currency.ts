/**
 * Repräsentiert die Wechselkurstabelle relativ zu USD als Basiswährung (1.0 USD).
 * Jeder Wert gibt den Gegenwert einer Einheit dieser Währung in USD an.
 */
export type CurrencyRatesMap = Record<string, number>;

/**
 * Antwort der /api/rates Schnittstelle.
 */
export interface ExchangeRatesApiResponse {
  readonly baseCurrency: string;
  readonly ratesInUsd: CurrencyRatesMap;
  readonly lastUpdatedAt: number;
  readonly isLive: boolean;
}

/**
 * Standard-Wechselkurse (Gegenwert in USD) als stabiler Offline-Fallback.
 */
export const DEFAULT_FALLBACK_RATES_IN_USD: CurrencyRatesMap = {
  USD: 1.0,
  EUR: 1.08,
  GBP: 1.28,
  CHF: 1.15,
  JPY: 0.0065,
  CAD: 0.73,
  AUD: 0.65,
  CNY: 0.14,
  BRL: 0.178,
  CZK: 0.0454,
  DKK: 0.1482,
  HKD: 0.1275,
  HUF: 0.003,
  IDR: 0.0000548,
  ILS: 0.3122,
  INR: 0.0106,
  ISK: 0.0081,
  KRW: 0.00075,
  MXN: 0.0535,
  MYR: 0.2452,
  NOK: 0.1049,
  NZD: 0.5556,
  PHP: 0.0157,
  PLN: 0.2513,
  RON: 0.2072,
  SEK: 0.1002,
  SGD: 0.7777,
  THB: 0.0296,
  TRY: 0.0199,
  ZAR: 0.0598,
  BTC: 76000.0,
  ETH: 2250.0,
  SOL: 90.0,
};

/**
 * Krypto-Assets in der Kursliste, abgegrenzt von Fiat-Währungen.
 */
export const CRYPTO_CURRENCY_CODES: ReadonlySet<string> = new Set([
  "BTC",
  "ETH",
  "SOL",
]);

/**
 * Anzahl der unterstützten Währungen, abgeleitet aus der Kursliste.
 * Eine Quelle für UI-Texte, damit Zahlen nicht wieder auseinanderlaufen.
 */
export const CURRENCY_COUNTS: {
  readonly fiat: number;
  readonly crypto: number;
} = {
  fiat: Object.keys(DEFAULT_FALLBACK_RATES_IN_USD).filter(
    (code) => !CRYPTO_CURRENCY_CODES.has(code)
  ).length,
  crypto: Object.keys(DEFAULT_FALLBACK_RATES_IN_USD).filter((code) =>
    CRYPTO_CURRENCY_CODES.has(code)
  ).length,
};

/**
 * Zuordnung bekannter Währungssymbole zu standardisierten ISO-Codes.
 */
export const CURRENCY_SYMBOL_TO_CODE: Readonly<Record<string, string>> = {
  $: "USD",
  "€": "EUR",
  "£": "GBP",
  "¥": "JPY",
  "₿": "BTC",
};

/**
 * Liste gängiger Währungscodes für schnelle Validierung im Lexer.
 */
export const KNOWN_CURRENCY_CODES: ReadonlySet<string> = new Set([
  "USD",
  "EUR",
  "GBP",
  "JPY",
  "CHF",
  "CAD",
  "AUD",
  "CNY",
  "BTC",
  "ETH",
  "SOL",
]);
