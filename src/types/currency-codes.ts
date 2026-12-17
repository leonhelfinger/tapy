/**
 * Aktive ISO-4217-Codes (Fiat, Fonds und Edelmetalle).
 *
 * Zweck: einen echten Währungscode von einem Tippfehler unterscheiden zu können.
 * Tapy liefert nur für einen Teil dieser Codes einen Kurs aus; alles andere ist
 * bekannt, aber ohne Kurs (siehe `classifyCurrencyCode` in `src/engine/lexer-tokens.ts`).
 *
 * Krypto-Assets (BTC/ETH/SOL) sind keine ISO-4217-Codes und stehen deshalb separat
 * in `KNOWN_CURRENCY_CODES` in `src/types/currency.ts`.
 */
export const ISO_4217_CURRENCY_CODES: ReadonlySet<string> = new Set(
  `AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BOV
  BRL BSD BTN BWP BYN BZD CAD CDF CHE CHF CHW CLF CLP CNY COP COU CRC CUC CUP CVE
  CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD
  HNL HTG HUF IDR ILS INR IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT
  LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MXV MYR
  MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF
  SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND
  TOP TRY TTD TWD TZS UAH UGX USD USN UYI UYU UYW UZS VED VES VND VUV WST XAF XAG
  XAU XBA XBB XBC XBD XCD XCG XDR XOF XPD XPF XPT XSU XTS XUA XXX YER ZAR ZMW ZWG`
    .split(/\s+/)
    .filter((code) => code.length > 0)
);

export function isIso4217CurrencyCode(code: string | undefined): boolean {
  return code !== undefined && ISO_4217_CURRENCY_CODES.has(code.toUpperCase());
}
