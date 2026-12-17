import { describe, expect, it, beforeEach } from "vitest";
import {
  CalculationContext,
  evaluateSheet,
  SuccessfulCalculation,
  FailedCalculation,
} from "@/engine";

describe("Tapy Währungs- und Krypto-Umrechnung", () => {
  let context: CalculationContext;

  beforeEach(() => {
    context = new CalculationContext();
    // Determinierte Test-Kurse relativ zu USD
    context.setExchangeRates({
      USD: 1.0,
      EUR: 1.1, // 1 EUR = 1.10 USD
      GBP: 1.3, // 1 GBP = 1.30 USD
      JPY: 0.007, // 1 JPY = 0.007 USD
      BTC: 60000.0, // 1 BTC = 60,000 USD
      ETH: 3000.0, // 1 ETH = 3,000 USD
      SOL: 150.0, // 1 SOL = 150 USD
    });
  });

  it("konvertiert '100 EUR in USD' korrekt", () => {
    const sheet = evaluateSheet(["100 EUR in USD"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(110, 2);
    expect(result.currencyCode).toBe("USD");
    expect(result.formattedResultString).toBe("110 USD");
  });

  it("formatiert Währungsbeträge mit 2 Nachkommastellen und Tausendertrennzeichen", () => {
    const sheet = evaluateSheet(["3800 EUR", "581.446 EUR", "1020"], context);
    const line1 = sheet[0].calculationResult as SuccessfulCalculation;
    const line2 = sheet[1].calculationResult as SuccessfulCalculation;
    const line3 = sheet[2].calculationResult as SuccessfulCalculation;

    expect(line1.formattedResultString).toBe("3.800 EUR");
    expect(line2.formattedResultString).toBe("581,45 EUR");
    expect(line3.formattedResultString).toBe("1.020");
  });

  it("konvertiert '55 USD to EUR' korrekt", () => {
    const sheet = evaluateSheet(["55 USD to EUR"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(50, 2);
    expect(result.currencyCode).toBe("EUR");
    expect(result.formattedResultString).toBe("50 EUR");
  });

  it("konvertiert '1.5 BTC in EUR' korrekt", () => {
    const sheet = evaluateSheet(["1.5 BTC in EUR"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(81818.18, 1);
    expect(result.currencyCode).toBe("EUR");
  });

  it("konvertiert '0.5 BTC in EUR' korrekt", () => {
    const sheet = evaluateSheet(["0.5 BTC in EUR"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(27272.72, 1);
    expect(result.currencyCode).toBe("EUR");
  });

  it("berechnet gemischte Summe '$100 + 50 EUR' mit Leitwährung USD", () => {
    const sheet = evaluateSheet(["$100 + 50 EUR"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(155, 2);
    expect(result.currencyCode).toBe("USD");
  });

  it("berechnet gemischte Summe '100 EUR + $55' mit Leitwährung EUR", () => {
    const sheet = evaluateSheet(["100 EUR + $55"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(150, 2);
    expect(result.currencyCode).toBe("EUR");
  });

  it("unterstützt Krypto-Umrechnung von ETH in USD", () => {
    const sheet = evaluateSheet(["2 ETH in USD"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBe(6000);
    expect(result.currencyCode).toBe("USD");
  });

  it("unterstützt SOL Krypto-Umrechnung", () => {
    const sheet = evaluateSheet(["10 SOL in EUR"], context);
    const result = sheet[0].calculationResult as SuccessfulCalculation;
    expect(result.status).toBe("Success");
    expect(result.computedValue).toBeCloseTo(1363.64, 1);
  });

  it("behält Währung über Variablenzuweisungen bei", () => {
    const sheet = evaluateSheet(["miete = 1000 EUR", "miete in USD"], context);
    const line2 = sheet[1].calculationResult as SuccessfulCalculation;
    expect(line2.status).toBe("Success");
    expect(line2.computedValue).toBeCloseTo(1100, 2);
    expect(line2.currencyCode).toBe("USD");
  });

  it("unterstützt Währungskonvertierung über Zeilenreferenz", () => {
    const sheet = evaluateSheet(["500 EUR", "line1 in USD"], context);
    const line2 = sheet[1].calculationResult as SuccessfulCalculation;
    expect(line2.status).toBe("Success");
    expect(line2.computedValue).toBeCloseTo(550, 2);
    expect(line2.currencyCode).toBe("USD");
  });

  it("liefert Fehler bei nicht unterstützter Währung", () => {
    const sheet = evaluateSheet(["100 XYZ in USD"], context);
    const result = sheet[0].calculationResult as FailedCalculation;
    expect(result.status).toBe("Error");
  });

  it("rechnet das gesamte 21-zeilige Haushalts-Sheet ohne Fehler durch", () => {
    const document = [
      "# Haushalts- & Budgetplan (Tapy)",
      "",
      "Warmmiete: 850 + Nebenkosten: 170",
      "Lebensmittel & Drogerie = 420",
      "Strom & Internet: 65 + 45",
      "",
      "monatliche_fixkosten = line3 + line4 + line5",
      "",
      "// Einnahmen & Währungen",
      "brutto_einkommen = 3800 EUR",
      "abzuege = 30%",
      "netto_gehalt = brutto_einkommen - abzuege",
      "",
      "// Krypto & Auslandsinvestments",
      "krypto_sparplan = 0.01 BTC in EUR",
      "us_dividenden = $250 in EUR",
      "sparquote = 20% of netto_gehalt",
      "",
      "frei_verfuegbar = netto_gehalt - monatliche_fixkosten - sparquote - krypto_sparplan + us_dividenden",
      "",
      "total",
    ];

    const sheet = evaluateSheet(document, context);
    const errorLines = sheet.filter(
      (l) => l.calculationResult.status === "Error"
    );
    expect(errorLines).toHaveLength(0);

    const line3 = sheet[2].calculationResult as SuccessfulCalculation;
    expect(line3.computedValue).toBe(1020);

    const line4 = sheet[3].calculationResult as SuccessfulCalculation;
    expect(line4.computedValue).toBe(420);
    expect(line4.assignedVariableName).toBe("Lebensmittel & Drogerie");

    const line5 = sheet[4].calculationResult as SuccessfulCalculation;
    expect(line5.computedValue).toBe(110);

    const line7 = sheet[6].calculationResult as SuccessfulCalculation;
    expect(line7.computedValue).toBe(1550);

    const line10 = sheet[9].calculationResult as SuccessfulCalculation;
    expect(line10.computedValue).toBe(3800);
    expect(line10.currencyCode).toBe("EUR");

    const line12 = sheet[11].calculationResult as SuccessfulCalculation;
    expect(line12.computedValue).toBe(2660);
    expect(line12.currencyCode).toBe("EUR");

    const line19 = sheet[18].calculationResult as SuccessfulCalculation;
    expect(line19.status).toBe("Success");

    const line21 = sheet[20].calculationResult as SuccessfulCalculation;
    expect(line21.status).toBe("Success");
  });

  describe("Natural Percentage & Multi-Currency Flow (EGM Feature)", () => {
    it("berechnet '1.200 EUR + 19% in USD' mit korrekter Bindung und Konvertierung", () => {
      // 1.200 EUR + 19% = 1428 EUR. In USD (Kurs 1.10) = 1570.80 USD
      const sheet = evaluateSheet(["1.200 EUR + 19% in USD"], context);
      const res = sheet[0].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(1570.8, 2);
      expect(res.currencyCode).toBe("USD");
      expect(res.formattedResultString).toBe("1.570,8 USD");
    });

    it("ignoriert beschreibendes 'MwSt'-Label bei '1.200 EUR + 19% MwSt in USD'", () => {
      const sheet = evaluateSheet(["1.200 EUR + 19% MwSt in USD"], context);
      const res = sheet[0].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(1570.8, 2);
      expect(res.currencyCode).toBe("USD");
      expect(res.formattedResultString).toBe("1.570,8 USD");
    });

    it("unterstützt deutsche Komma-Dezimalzahlen wie '1.200,50 EUR + 10% in USD'", () => {
      // 1200.50 + 10% = 1320.55 EUR. In USD (Kurs 1.10) = 1452.605 -> 1452.61 USD
      const sheet = evaluateSheet(["1.200,50 EUR + 10% in USD"], context);
      const res = sheet[0].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(1452.61, 2);
      expect(res.currencyCode).toBe("USD");
    });

    it("berechnet Skonto/Discount-Abzüge mit Zielwährung: '2000 USD - 10% discount in EUR'", () => {
      // 2000 - 10% = 1800 USD. In EUR (1800 / 1.10) = 1636.3636 EUR
      const sheet = evaluateSheet(["2000 USD - 10% discount in EUR"], context);
      const res = sheet[0].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(1636.36, 2);
      expect(res.currencyCode).toBe("EUR");
    });

    it("verbindet gemischte Währungsadditionen mit Prozentzuschlag: '100 EUR + $50 + 10% in USD'", () => {
      // 100 EUR (=110 USD) + 50 USD = 160 USD + 10% = 176 USD
      const sheet = evaluateSheet(["100 EUR + $50 + 10% in USD"], context);
      const res = sheet[0].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(176, 2);
      expect(res.currencyCode).toBe("USD");
    });

    it("aggregiert Multi-Currency Zeilen im Summen-Akkumulator mit Leitwährung (EUR)", () => {
      // 100 EUR + 55 USD (55 / 1.10 = 50 EUR) = 150 EUR
      const sheet = evaluateSheet(["100 EUR", "55 USD", "sum"], context);
      const res = sheet[2].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(150, 2);
      expect(res.currencyCode).toBe("EUR");
      expect(res.formattedResultString).toBe("150 EUR");
    });

    it("unterstützt geklammerte Nachberechnungen nach Währungskonvertierung: '(1200 EUR in USD) + 100 USD'", () => {
      // 1200 * 1.10 = 1320 USD + 100 USD = 1420 USD
      const sheet = evaluateSheet(["(1200 EUR in USD) + 100 USD"], context);
      const res = sheet[0].calculationResult as SuccessfulCalculation;
      expect(res.status).toBe("Success");
      expect(res.computedValue).toBeCloseTo(1420, 2);
      expect(res.currencyCode).toBe("USD");
      expect(res.formattedResultString).toBe("1.420 USD");
    });
  });
});
