# Tapy 1.0.0 — 19. November 2026

Erste öffentliche Version. Ein Rechner, der wie ein Notizblock funktioniert: jede Zeile
rechnet, das Ergebnis steht daneben, alles bleibt auf dem Gerät.

## Das ist drin

- **Zeilenweise Berechnung.** Jede Zeile ist ein Ausdruck, die Zeile ohne Gleichheitszeichen
  ist die Summe. Variablen (`rate = 65`), Zeilenreferenzen (`prev`, `total`, `sum`),
  Prozentrechnung (`1450 + 8.25%`) und gemischte Ausdrücke.
- **33 Währungen.** 30 Fiat-Währungen inklusive USD sowie BTC, ETH und SOL. Die Kurse sind
  feste Richtwerte mit Stand dieses Releases und werden nicht laufend aktualisiert.
  Der Rechner funktioniert ohne Internetverbindung.
- **Sheets, Ordner, Tabs, Verlauf, Papierkorb.** Lokal gespeichert, in der App und im Browser.
- **Sicherung als JSON-Datei.** Unter Einstellungen → Allgemein → „Sicherungen" schreibt
  „Sicherung jetzt erstellen" den Arbeitsbereich als `tapy-backup-<Datum>.json`
  (Sheets und Einstellungen). Weitere Exportformate (PDF, PNG, Markdown, CSV) und
  ein Import gehören nicht zu 1.0.
- **Desktop-App für macOS.** DMG mit 6,6 MB, Apple Silicon, macOS 10.15 oder neuer.
  `Option + Leertaste` holt Tapy von überall nach vorn, ein zweites Drücken versteckt es wieder.
- **Web-App** mit demselben Rechenkern, Speicherung im Browser.
- **9 Sprachen:** Deutsch, Englisch, Spanisch, Französisch, Indonesisch, Italienisch,
  Japanisch, Portugiesisch, Chinesisch.

## Das ist ausdrücklich nicht drin

- **Keine Konten.** Es gibt keine Anmeldung, kein Profil, keinen Anmelde-Button.
- **Kein Abgleich zwischen Geräten.** Ein Sheet lebt auf dem Gerät, auf dem es entstanden ist.
- **Kein Teilen.** Keine Einladungen, keine Freigabe-Links, keine Zusammenarbeit.
- **Keine laufend aktualisierten Kurse.** Die 33 Kurse sind mit der Version ausgeliefert und
  tragen das Datum dieses Releases.
- **Keine Einheiten-Umrechnung, keine Aktien, kein Wetter, kein Wissensabruf.** Diese
  Einstellungsseiten sind in 1.0 nicht enthalten.

## Erster Start unter macOS

Tapy 1.0 wird ohne Apple-Entwicklerkonto ausgeliefert. macOS zeigt beim ersten Start deshalb
die Warnung, der Entwickler könne nicht verifiziert werden. Das ist erwartet und kein Defekt.

1. DMG öffnen und **Tapy** in den Ordner **Programme** ziehen.
2. Im Ordner **Programme** mit der rechten Maustaste (oder `Ctrl`-Klick) auf **Tapy** klicken
   und **Öffnen** wählen.
3. Im Dialog erneut **Öffnen** bestätigen.

Danach startet die App wie jede andere. Alternativ über **Systemeinstellungen** →
**Datenschutz & Sicherheit** → **Dennoch öffnen**.

## Netzwerk

Der Rechner braucht kein Netz. Zwei Verbindungen entstehen trotzdem, beide ohne Inhalte:
Beim Start fragt Tapy `gettapy.com`, ob eine neuere Version vorliegt — in 1.0 wird dabei
nichts installiert. Und die Web-App lädt ihre Kursdatei vom eigenen Host. Die Desktop-App
enthält diese Datei bereits. Keine Telemetrie, keine Analyse-Dienste, keine Inhalte Ihrer
Berechnungen verlassen das Gerät.

## Was als Nächstes kommt

- Konten und Abgleich zwischen Geräten, dann geteilte Sheets. Die Datenbank dafür steht,
  die Oberfläche ist in 1.0 nicht erreichbar.
- Ein Build für Intel-Macs. Der 1.0-Build läuft auf Apple Silicon.

Bis dahin gilt: eine neue Version laden Sie von `gettapy.com` und ziehen sie über die alte
App im Ordner **Programme**.
