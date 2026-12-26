# DATEV FiBu — Test auf der Test-Production

Nach dem Deploy von `feat/finance-datev-buchungsstapel` (Migration `20260907140000_finance_datev_buchungsstapel.sql`). **Kein** `npm run dev`, kein localhost.

App: https://simplave.example.com/

Der Vitest-Goldstandard (EXTF-Header, Soll/Haben, BU-Schlüssel) läuft in CI. Diese Schritte prüfen nur, dass UI, RLS und Download auf der Test-Production zusammenpassen.

## 1. Mapping

1. Anmelden mit `finance.manage` oder `finance.write`.
2. **Einstellungen → DATEV FiBu** (`/settings/modules/finance/datev`).
3. Verbindung anlegen: Test-Beraternummer, Mandantennummer, SKR 03, WJ-Beginn, Sachkontenlänge 4.
4. Preset-Konten und BU-Schlüssel speichern (Bank, Debitoren-/Kreditorenbasis, Erlöse 19/7/0 %, Aufwand, BU 3/2 und 9/8).

## 2. Belege

Im selben Mandanten, Zeitraum z. B. aktueller Monat:

- Eine Ausgangsrechnung Status `sent` (oder `paid` / `overdue`) mit Kundennummer, die Ziffern enthält.
- Optional: erfolgreiche Kundenzahlung (`succeeded`).
- Draft/void nicht verwenden — die werden nicht exportiert.

## 3. Export

1. **Finanzen → DATEV-Export** (`/dashboard/finance/datev-export`).
2. Ziel, Von/Bis, Belegarten belassen, Export starten.
3. Status `GENERATED`: EXTF und Kontrollbericht laden.
4. EXTF: erste Zeile `EXTF;700;21;Buchungsstapel;13;…`, Encoding Windows-1252, Beträge mit Dezimalkomma.
5. Kontrollbericht: `lines_total`, `debit_EUR`, `errors`.
6. Zweiten Lauf **ohne** „bereits exportierte erneut“: `lines_total;0` für dieselben Belege.
7. Mit fehlendem Bankkonto speichern und erneut exportieren: Status `FAILED`, **keine** EXTF, Kontrollbericht enthält `MISSING_BANK`.

## Nicht in v1

Kein Journal, keine DATEV-connect-API, kein Lohn-EXTF, keine Mitarbeiter-Zahlungsläufe. Lohn-CSV bleibt unter Personal → DATEV / Lohn-Export.
