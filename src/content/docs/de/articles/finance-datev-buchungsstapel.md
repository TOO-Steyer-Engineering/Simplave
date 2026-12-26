# DATEV FiBu Buchungsstapel

**Überblick:** Ausgangsrechnungen, Gutschriften, Eingangsrechnungen und Zahlungen werden als DATEV-Buchungsstapel (EXTF, Kategorie 21) exportiert. Es gibt kein Hauptbuch und keinen DATEV-connect-Import in der App.

Lohn-DATEV bleibt getrennt unter **Einstellungen → Personal → DATEV**. Das ist ein vereinfachtes CSV, kein Buchungsstapel.

## Einrichten

**Einstellungen → DATEV FiBu**

1. Verbindung anlegen: Beraternummer, Mandantennummer, SKR 03 oder SKR 04, Wirtschaftsjahr-Beginn, Sachkontenlänge 4 oder 8.
2. Pflichtkonten prüfen: Bank, Debitoren-/Kreditorenbasis, Erlöse 19 % / 7 % / 0 %, Aufwand-Standard.
3. BU-Schlüssel prüfen: Umsatzsteuer und Vorsteuer je Steuersatz.

Ohne vollständiges Mapping startet der Export, legt aber **keine EXTF-Datei** an. Der Kontrollbericht listet die fehlenden Konten.

## Export

**Finanzen → Steuerung → DATEV-Export**

| Schritt | Inhalt |
| --- | --- |
| Zeitraum | Belegdatum von/bis |
| Belegarten | Ausgangsrechnungen, Gutschriften, Eingangsrechnungen, Kundenzahlungen, Kreditorenzahlungen |
| Erneut | Häkchen nur, wenn bereits exportierte Belege noch einmal in die Datei sollen |
| Dateien | EXTF (Windows-1252) und Kontrollbericht (UTF-8) |

Entwürfe und stornierte Belege werden nicht exportiert. Mischsteuersätze ergeben **eine Zeile pro Steuersatz**. Personenkonten entstehen aus Kunden- bzw. Lieferantennummer plus Basis (z. B. 10000 / 70000), nicht aus UUIDs.

Mitarbeiter-Zahlungsläufe gehören nicht in diesen Export.

## Nach dem Deploy prüfen (Test-Production)

Nur auf der Test-Production, nicht lokal:

1. Mandant öffnen, der `finance.write` oder `finance.manage` hat.
2. DATEV FiBu-Verbindung mit Test-Berater/Mandant und SKR-Preset speichern.
3. Eine versendete Rechnung und optional eine erfolgreiche Kundenzahlung im Zeitraum anlegen.
4. DATEV-Export starten.
5. EXTF laden: erste Zeile beginnt mit `EXTF;700;21;Buchungsstapel`.
6. Kontrollbericht laden: Zeilenanzahl und Fehlerzahl prüfen.
7. Zweiten Lauf **ohne** „bereits exportierte erneut“: 0 neue Buchungszeilen für dieselbe Rechnung.

Import in DATEV Rechnungswesen oder dem DATEV-Formatprüfer ist Abnahme in der Kanzlei, nicht der Alltagstest.

## Siehe auch

- [Finanzen – Auftrag und Steuerung](articles/finance-overview.md)
- [Lohn und DATEV](articles/payroll-and-datev.md)
- [Einstellungen – Orientierung](articles/settings-navigation.md)
