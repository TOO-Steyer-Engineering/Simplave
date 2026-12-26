# AP-KPI – Kanonische Definitionen (Definition Layer v1)

**Version:** 2026-03-26  
**Code:** `src/lib/finance/ap-kpi-definitions.ts`, `src/lib/finance/ap-kpi-service.ts`  
**Grundlage:** `public.finance_accounts_payable`, getrennt von Zahlungsläufen und Spesenbelegen (`AP_DOMAIN_RULES.md`).

---

## 1. Zweck

Dieses Dokument fixiert **Geschäftsbedeutung**, **erlaubte Datenquellen**, **Auschlüsse**, **Zeitlogik** und **Drilldown-Semantik** für die AP-KPI-Menge. Späteres Steering importiert diese Regeln; **keine** Vermischung von Bestand, geplantem Auszahlungsprozess, Ausführung und Ausgabenbelegen in einem KPI ohne explizite Regel.

---

## 2. KPI-Katalog (Minimum)

| KPI-ID | Bedeutung | Art | Kanonische Quelle(n) | Ausgeschlossen (u. a.) |
|--------|-----------|-----|----------------------|-------------------------|
| `open_liabilities` | Summe/Anzahl offener Verbindlichkeiten (Rest > 0, Status open/partially_paid) | Bestand (Snapshot) | `finance_accounts_payable` | Zahlungsläufe, Spesen, Zahlungsbestätigungen (Kunden), `finance_payments` (AR-Kontext) |
| `due_today_liabilities` | Fällig **heute** (Stichtag) | Bestand | `finance_accounts_payable` | wie oben |
| `overdue_liabilities` | Überfällig (`due_date` < Stichtag) | Bestand | `finance_accounts_payable` | wie oben |
| `not_due_liabilities` | Noch nicht fällig (`due_date` > Stichtag) | Bestand | `finance_accounts_payable` | wie oben |
| `no_due_date_liabilities` | Offene Posten ohne gültiges `due_date` (kein `YYYY-MM-DD`) | Bestand | `finance_accounts_payable` | wie oben; **nicht** in `not_due`/`overdue`/`due_today` enthalten |
| `ap_aging` | Verteilung auf Aging-Buckets (current, 1_30, …) | Bestand / Bucket-Snapshot | `finance_accounts_payable` | Spesen, Kunden-Zahlungsbestätigungen, `finance_payments` |
| `planned_outflow` | Geplanter Auszahlungsbedarf (Prozess, **nicht** AP-Bestand) | Bewegung/Prozess | `vendor_payment_runs`, `vendor_payment_run_items` (vor Ausführung / pending) | AP-Tabelle, Spesen als Quelle |
| `executed_outflow` | Ausgeführte Lieferanten-Zahlungen (Lauf-Item-Ausführung) | Bewegung | `vendor_payment_run_items` (`executed_at`, `execution_status`) | wie oben |
| `expenses_recorded` | Erfasste Ausgaben (Belegnachweis) | Ausgabenlogik | `finance.expense_receipts` | AP-Bestand, Zahlungsläufe als Ersatz für Verbindlichkeit |

**Wichtig:** `vendor_payment_runs` definieren **keinen** offenen AP-Bestand neu. Offene Verbindlichkeiten kommen aus `finance_accounts_payable`.

---

## 2.1 UI-Schichten (Kurz)

| Fläche | Rolle |
|--------|--------|
| `finance-core-accounts-payable` | Operations-Worklist / Drilldowns zum **Bestand** (Definition Layer, `ap-kpi-service`-URLs) |
| `ap-liabilities-steering` | Steering: Bestand vs. Bewegung **nebeneinander**, eigenes Produkt |
| Vendor Payment Runs / Reporting | **Prozess**- und Lauf-KPIs, nicht als Ersatz für AP-Bestand |

---

## 3. Status-Regeln (AP-Bestand)

Status in `public.finance_accounts_payable`: `draft`, `open`, `partially_paid`, `paid`, `void`.

| Status | In „offene Verbindlichkeit“ (KPI) |
|--------|-----------------------------------|
| `draft` | Nein |
| `open`, `partially_paid` | Ja, wenn `remaining_minor` > 0 |
| `paid`, `void` | Nein |

„Überfällig“ ist **kein** DB-Status; es folgt aus `due_date` vs. Stichtag und offenem Rest.

**Teilzahlungen:** `partially_paid` mit `remaining_minor` > 0 zählt; vollständig ausgeglichene Posten sind `paid` (oder Rest 0).

---

## 4. Zeitanker (Primary)

| KPI-Gruppe | Primärer Zeitanker | Bemerkung |
|------------|--------------------|-----------|
| Bestands-KPIs (Slices) | Stichtag + `due_date` | Auswertung „wie am Tag X“ (UTC-Datum `YYYY-MM-DD`) |
| `ap_aging` | `due_date` + Stichtag | Bucket „current“ = noch nicht überfällig (`due_date` ≥ Stichtag) |
| `planned_outflow` | Geplanter Ausführungs-/Einreichungszeitpunkt (Run/Item) | Solange kein vollständiges Feld dokumentiert: siehe `AP_OUTFLOW_DEFINITION.md` |
| `executed_outflow` | `executed_at` (Item) bzw. Run-Abschluss | Nicht abgedeckt: Zahlungen ohne Lauf |
| `expenses_recorded` | `expense_date` (Beleg) | Fallback bei fehlendem Feld: in der Auswertung explizit dokumentieren |

**Aggregationsgrains** (für späteres Steering): Tag / Woche / Monat (`ap-kpi-service.ts`).

---

## 5. Aging (AP)

Buckets: `current`, `1_30`, `31_60`, `61_90`, `90_plus` — gleiche Logik wie `computeAccountsPayableOverdueAgingBucket` / `reduceAccountsPayableAgingSummary`.  
Grenzen: Tage seit Fälligkeit bei überfälligen Posten; **current** = nicht überfällig.

---

## 6. Drilldown-Ziele

| KPI | Zielseite |
|-----|-----------|
| Bestands-KPIs / Aging | `/dashboard/finance/finance-core-accounts-payable` mit `apOpen`, `apDueSlice`, `apAging` |
| `planned_outflow` | Vendor Payment Runs (Liste) |
| `executed_outflow` | Vendor Payment Reporting |
| `expenses_recorded` | Expense Receipts |

Prozess-Drilldowns sind **kein** Ersatz für AP-Bestands-Drilldown.

---

## 7. Filter (Vorbereitung Steering)

Pro Dimension: Periode, ggf. `legal_entity_id`, Lieferant, Status, Aging-Bucket.  
Einschränkungen: nicht überall zuverlässig, wenn Stammdaten (z. B. `vendor_id` auf Spesen) fehlen — in der jeweiligen Domäne dokumentiert.

---

## 8. Ausnahmen / Nicht-Ziele dieses Blocks

- Kein AP-Steering-Dashboard, keine zentrale Cash-Übersicht.
- Keine Prognose-/Szenario-UI.

---

## 9. Referenzen

- `AP_OPEN_ITEMS_DEFINITION.md` (AP-Bestand)
- `AP_OUTFLOW_DEFINITION.md` (Outflow-Trennung)
- `AP_DOMAIN_RULES.md`
