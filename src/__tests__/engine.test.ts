import { describe, expect, it } from "vitest";
import {
  evaluateSheet,
  evaluateExpressionLine,
  CalculationContext,
  SuccessfulCalculation,
  FailedCalculation,
} from "@/engine";

describe("Tapy Core Calculation Engine", () => {
  describe("Grundrechenarten", () => {
    it("berechnet einfache Addition", () => {
      const sheet = evaluateSheet(["10 + 25"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(35);
      expect(result.formattedResultString).toBe("35");
    });

    it("berechnet einfache Subtraktion", () => {
      const sheet = evaluateSheet(["100 - 45"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(55);
    });

    it("berechnet Multiplikation mit Stern", () => {
      const sheet = evaluateSheet(["12 * 8"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(96);
    });

    it("berechnet Multiplikation mit Unicode Malzeichen (×)", () => {
      const sheet = evaluateSheet(["7 × 6"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(42);
    });

    it("berechnet Division mit Schrägstrich", () => {
      const sheet = evaluateSheet(["144 / 12"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(12);
    });

    it("berechnet Division mit Unicode Divisionszeichen (÷)", () => {
      const sheet = evaluateSheet(["100 ÷ 4"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(25);
    });

    it("berechnet Exponenten mit ^", () => {
      const sheet = evaluateSheet(["2 ^ 8"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(256);
    });

    it("beachtet Punkt-vor-Strich Operator-Präzedenz", () => {
      const sheet = evaluateSheet(["2 + 3 * 4"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(14);
    });

    it("berücksichtigt Klammern vor Multiplikation", () => {
      const sheet = evaluateSheet(["(2 + 3) * 4"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(20);
    });

    it("wertet verschachtelte Klammerausdrücke korrekt aus", () => {
      const sheet = evaluateSheet(["((10 + 5) * 2) / 3"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(10);
    });

    it("unterstützt unäre Minuszeichen für negative Zahlen", () => {
      const sheet = evaluateSheet(["-15 + 20"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(5);
    });

    it("unterstützt Dezimalzahlen mit Punkt", () => {
      const sheet = evaluateSheet(["1.5 + 2.75"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(4.25);
    });
  });

  describe("Natürliche Prozentrechnung", () => {
    it("berechnet '20% of 150' natürlich", () => {
      const sheet = evaluateSheet(["20% of 150"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(30);
    });

    it("unterstützt deutsches '20% von 150'", () => {
      const sheet = evaluateSheet(["20% von 150"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(30);
    });

    it("berechnet prozentualen Aufschlag '100 + 19%'", () => {
      const sheet = evaluateSheet(["100 + 19%"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(119);
    });

    it("berechnet prozentualen Abschlag '80 - 15%'", () => {
      const sheet = evaluateSheet(["80 - 15%"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(68);
    });

    it("berechnet prozentuale Multiplikation '50 * 10%'", () => {
      const sheet = evaluateSheet(["50 * 10%"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(5);
    });

    it("berechnet Division durch Prozentsatz '100 / 20%'", () => {
      const sheet = evaluateSheet(["100 / 20%"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(500);
    });

    it("berechnet mehrstufige prozentuale Zinseszins-Aufschläge", () => {
      const sheet = evaluateSheet(["100 + 10% + 10%"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(121);
    });
  });

  describe("Variablen und Zeilenbezüge", () => {
    it("weist Variablen zu und gibt deren Wert zurück (total = 250)", () => {
      const sheet = evaluateSheet(["total = 250"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(250);
      expect(result.assignedVariableName).toBe("total");
    });

    it("nutzt zuvor definierte Variablen in späteren Zeilen", () => {
      const sheet = evaluateSheet(["x = 50", "x * 2"]);
      const firstLine = sheet[0].calculationResult as SuccessfulCalculation;
      const secondLine = sheet[1].calculationResult as SuccessfulCalculation;

      expect(firstLine.computedValue).toBe(50);
      expect(secondLine.status).toBe("Success");
      expect(secondLine.computedValue).toBe(100);
    });

    it("unterstützt komplexe Variablen-Kombinationen", () => {
      const lines = [
        "preis = 200",
        "rabatt = 15%",
        "endpreis = preis - rabatt",
      ];
      const sheet = evaluateSheet(lines);
      const endLine = sheet[2].calculationResult as SuccessfulCalculation;
      expect(endLine.status).toBe("Success");
      expect(endLine.computedValue).toBe(170);
    });

    it("unterstützt direkte Auswertung mit evaluateExpressionLine und individuellem Kontext", () => {
      const context = new CalculationContext();
      context.setVariable("grundgehalt", 3000);
      const result = evaluateExpressionLine(
        "grundgehalt + 500",
        context,
        1
      ) as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(3500);
    });

    it("unterstützt explizite Zeilenreferenzen wie 'line1 * 2'", () => {
      const lines = ["150", "line1 * 2"];
      const sheet = evaluateSheet(lines);
      const secondLine = sheet[1].calculationResult as SuccessfulCalculation;
      expect(secondLine.status).toBe("Success");
      expect(secondLine.computedValue).toBe(300);
    });

    it("unterstützt Zeilenreferenzen mit Leerzeichen und Großschreibung 'Line 1 + 50'", () => {
      const lines = ["100", "Line 1 + 50"];
      const sheet = evaluateSheet(lines);
      const secondLine = sheet[1].calculationResult as SuccessfulCalculation;
      expect(secondLine.status).toBe("Success");
      expect(secondLine.computedValue).toBe(150);
    });

    it("unterstützt deutsche Zeilenreferenzen 'Zeile 1 * 3'", () => {
      const lines = ["50", "Zeile 1 * 3"];
      const sheet = evaluateSheet(lines);
      const secondLine = sheet[1].calculationResult as SuccessfulCalculation;
      expect(secondLine.status).toBe("Success");
      expect(secondLine.computedValue).toBe(150);
    });

    it("unterstützt relative Vorzeilen-Referenzen mit 'prev'", () => {
      const lines = ["80", "prev + 20"];
      const sheet = evaluateSheet(lines);
      const secondLine = sheet[1].calculationResult as SuccessfulCalculation;
      expect(secondLine.status).toBe("Success");
      expect(secondLine.computedValue).toBe(100);
    });

    it("unterstützt den 'sum' Akkumulator für vorherige Zeilen", () => {
      const lines = ["100", "200", "50", "sum"];
      const sheet = evaluateSheet(lines);
      const sumLine = sheet[3].calculationResult as SuccessfulCalculation;
      expect(sumLine.status).toBe("Success");
      expect(sumLine.computedValue).toBe(350);
    });
  });

  describe("Freitext-Ignorierung & Notizen", () => {
    it("liefert leeres Ergebnis für reine Notiz-Zeilen ohne Zahlen", () => {
      const sheet = evaluateSheet(["Projektplanung für Q3"]);
      expect(sheet[0].calculationResult.status).toBe("Empty");
    });

    it("ignoriert Hash-Kommentare (# Kommentar)", () => {
      const sheet = evaluateSheet(["# Budgetübersicht 2026"]);
      expect(sheet[0].calculationResult.status).toBe("Empty");
    });

    it("ignoriert Slash-Kommentare (// Notiz)", () => {
      const sheet = evaluateSheet(["// Interne Notiz: Nicht teilen"]);
      expect(sheet[0].calculationResult.status).toBe("Empty");
    });

    it("liefert leeres Ergebnis für Leerzeilen", () => {
      const sheet = evaluateSheet(["   "]);
      expect(sheet[0].calculationResult.status).toBe("Empty");
    });

    it("ignoriert Textzeilen mit Zahlen ohne Operatoren ('Raum 101')", () => {
      const sheet = evaluateSheet(["Raum 101"]);
      expect(sheet[0].calculationResult.status).toBe("Empty");
    });

    it("ignoriert beschreibende Labels vor Rechnungen ('Miete: 850 + 150')", () => {
      const sheet = evaluateSheet(["Miete: 850 + 150"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(1000);
    });

    it("ignoriert Wörter innerhalb von Rechnungen ('5 Äpfel * 3 Euro')", () => {
      const sheet = evaluateSheet(["5 Äpfel * 3 Euro"]);
      const result = sheet[0].calculationResult as SuccessfulCalculation;
      expect(result.status).toBe("Success");
      expect(result.computedValue).toBe(15);
    });
  });

  describe("Fehlerbehandlung und Randfälle", () => {
    it("gibt Fehler bei Division durch 0 zurück", () => {
      const sheet = evaluateSheet(["100 / 0"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result.errorMessage).toContain("Division durch 0");
    });

    it("gibt Fehler bei unbekannter Variable zurück", () => {
      const sheet = evaluateSheet(["unbekannt + 10"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result.errorMessage).toContain("Unbekannte Variable");
    });

    it("gibt Fehler bei fehlender schließender Klammer zurück", () => {
      const sheet = evaluateSheet(["(10 + 20"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result.errorMessage).toContain("Schließende Klammer");
    });

    it("gibt Fehler bei unvollständigem Ausdruck zurück", () => {
      const sheet = evaluateSheet(["10 +"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
    });

    it("fängt Rest-Tokens am Zeilenende als Syntax-Fehler ab (10 + 20 500)", () => {
      const sheet = evaluateSheet(["10 + 20 500"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result.errorMessage).toContain("Unerwartetes Token am Zeilenende");
    });

    it("fängt nicht-finite Ergebnisse (Überläufe) mit status Error ab (10 ^ 400)", () => {
      const sheet = evaluateSheet(["10 ^ 400"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result.errorMessage).toContain("Numerischer Überlauf");
    });

    it("gibt Fehler bei ungültiger oder Vorwärts-Zeilenreferenz zurück", () => {
      const sheet = evaluateSheet(["line 99 + 10"]);
      const result = sheet[0].calculationResult as FailedCalculation;
      expect(result.status).toBe("Error");
      expect(result.errorMessage).toContain("nicht erlaubt");
    });

    it("evaluiert 1.000 Zeilen linear und performant in unter 200ms", () => {
      const thousandLines = Array.from(
        { length: 1000 },
        (_, i) => `x_${i} = ${i} + 1`
      );
      const start = performance.now();
      const results = evaluateSheet(thousandLines);
      const durationMs = performance.now() - start;

      expect(results).toHaveLength(1000);
      expect(results[999].calculationResult.status).toBe("Success");
      expect(durationMs).toBeLessThan(200);
    });
  });
});
