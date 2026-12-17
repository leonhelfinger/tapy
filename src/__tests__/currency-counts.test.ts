import { describe, expect, it } from "vitest";
import {
  CURRENCY_COUNTS,
  CRYPTO_CURRENCY_CODES,
  DEFAULT_FALLBACK_RATES_IN_USD,
} from "@/types/currency";
import { TRANSLATIONS_BY_LOCALE, translateKey } from "@/lib/i18n";

describe("Währungszahlen in UI-Texten", () => {
  it("leitet 30 Fiat- und 3 Kryptowährungen aus der Kursliste ab", () => {
    const codes = Object.keys(DEFAULT_FALLBACK_RATES_IN_USD);
    const cryptoCodes = codes.filter((code) => CRYPTO_CURRENCY_CODES.has(code));
    expect(CURRENCY_COUNTS).toEqual({
      fiat: codes.length - cryptoCodes.length,
      crypto: cryptoCodes.length,
    });
    expect(CURRENCY_COUNTS).toEqual({ fiat: 30, crypto: 3 });
  });

  it("setzt die abgeleiteten Zahlen in allen Locales ein", () => {
    const parameterizedKeys = [
      "settings.dataSources.autoUpdateRatesDescription",
      "settings.dataSources.fiatCryptoSummary",
      "settings.store.storeFeature2",
    ] as const;
    for (const locale of Object.keys(TRANSLATIONS_BY_LOCALE) as Array<
      keyof typeof TRANSLATIONS_BY_LOCALE
    >) {
      for (const key of parameterizedKeys) {
        const text = translateKey(locale, key, CURRENCY_COUNTS);
        expect(text).not.toMatch(/\{fiat\}|\{crypto\}/);
        expect(text).not.toMatch(/\b190\b/);
        expect(text).toContain(String(CURRENCY_COUNTS.fiat));
        expect(text).toContain(String(CURRENCY_COUNTS.crypto));
      }
    }
  });

  it("formatiert die deutsche Zusammenfassung mit 30 Fiat und 3 Krypto", () => {
    expect(
      translateKey(
        "de",
        "settings.dataSources.fiatCryptoSummary",
        CURRENCY_COUNTS
      )
    ).toBe("30 Fiat- · 3 Kryptowährungen");
  });

  it("lässt unbekannte Platzhalter unverändert stehen", () => {
    expect(
      translateKey("de", "settings.dataSources.fiatCryptoSummary", {
        fiat: 30,
      })
    ).toBe("30 Fiat- · {crypto} Kryptowährungen");
  });
});
