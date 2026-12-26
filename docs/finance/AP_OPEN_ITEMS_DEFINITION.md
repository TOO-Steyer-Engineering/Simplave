# Accounts Payable / Offene Verbindlichkeiten – Fachdefinition (Phase 1)

**Version:** 2026-03-28  
**Kanonische Tabelle:** `public.finance_accounts_payable`  
**Kanonischer Service:** `src/lib/finance/accounts-payable-service.ts`

---

## 1. Zweck

Diese Definition beschreibt **Bestandsverbindlichkeiten gegenüber Lieferanten** (Eingangsrechnung / offene Posten AP) als **Gegenstück** zu den Forderungen in `OPEN_ITEMS_DEFINITION.md` (Ausgangsrechnungen / Kunden).

---

## 2. Was „offen“ ist

Ein Datensatz gilt als **offene Verbindlichkeit** für Kennzahlen (offen / fällig / überfällig), wenn:

- `status` ∈ { `open`, `partially_paid` }
- `remaining_minor` > 0

`draft` ist **kein** gebuchter Bestand für diese KPIs.  
`paid` und `void` sind **abgeschlossen** (kein offener Rest im KPI-Sinne).

---

## 3. Fällig und überfällig (abgeleitet, nicht persistiert)

Stichtag `today` = Kalendertag (UTC-Datum `YYYY-MM-DD`).

| Begriff        | Bedingung |
|----------------|-----------|
| **Noch nicht fällig** | gültiges `due_date` (`YYYY-MM-DD`) > `today` |
| **Fällig (heute)**   | gültiges `due_date` = `today` |
| **Überfällig**       | gültiges `due_date` < `today` |
| **Ohne Fälligkeit**  | kein gültiges `due_date` (leer oder kein `YYYY-MM-DD`) — **nicht** als „noch nicht fällig“ oder „überfällig“ im Slice-Sinne; eigener KPI-/Listen-Slice `no_due_date` |

`overdue` ist **kein** eigener DB-Status; er ergibt sich aus `due_date` + offenem Rest. Die Auswertung nutzt `parseIsoDateOrNull` (`receivables-vs-liabilities-foundation.ts`), damit leere Strings nicht als „überfällig“ zählen.

---

## 4. Aggregate (Service)

`getAccountsPayableAggregates` liefert u. a.:

- Summen und Anzahlen für **noch nicht fällig**, **fällig heute**, **überfällig** und **ohne gültiges Fälligkeitsdatum** (`noDueDateTotalMinor` / `noDueDateCount`) — jeweils nur bei offenen Verbindlichkeiten im Sinne von Abschnitt 2.

---

## 5. Was **nicht** zum AP-Kanon gehört

| Quelle | Grund |
|--------|--------|
| Vendor Payment Runs | Zahlungs**prozess**, nicht Verbindlichkeitsbestand |
| `finance.expense_receipts` | Aufwands-/Beleglogik; optional `vendor_id` nur für Stammdaten-Zuordnung |
| `finance.payment_confirmations` | An `finance.invoices` / Kunden gebunden – **nicht** Lieferanten-AP |
| `public.finance_payments` | Zahlungseingänge zu **Ausgangs**rechnungen (AR) |

Siehe `AP_DOMAIN_RULES.md`.

---

## 6. KPI-Anschlussfähigkeit (später)

Sobald Posten gepflegt sind, sind **Summen, Anzahl, Aging** über `accounts-payable-service` reproduzierbar; Drilldown auf Listen- und Detailseiten unter `/dashboard/finance/finance-core-accounts-payable`.

---

## 7. UI: Operations-Worklist (`/dashboard/finance/finance-core-accounts-payable`)

Die Route **Verbindlichkeiten (Lieferanten)** ist die **operative Worklist** für den AP-Bestand (`listAccountsPayableItems`, kanonische GET-Parameter inkl. `apOpen`, `apDueSlice`, `apAging`, `asOf`). CSV-Export (`export.csv`) spiegelt dieselbe Filtersemantik.

**Kein** Ersatz für **AP/Liabilities Steering** (getrennte Steuerungs-Oberfläche), **kein** Forecast und **keine** Vermischung mit Zahlungslauf- oder Spesen-KPIs auf dieser Fläche — siehe `AP_DOMAIN_RULES.md` und `AP_KPI_DEFINITIONS.md`.

Der optionale GET-Parameter **`asOf`** kann in der UI gesetzt werden (Stichtag für Fälligkeit/Aging); er **verdoppelt** keine zweite Filtersemantik gegenüber dem Service.

---

## 8. Follow-up-/Workflow-Alignment (Domänengrenze)

AP bleibt **eigenständig** (kanonische Parameter, eigener Service). Ein **späteres** „URL-/Filter-first“-Andocken über Domänen hinweg ist **nicht** automatisch Teil der ersten Follow-up-Implementierungsstufe — siehe `FINANCE_FOLLOWUP_WORKFLOW_PHASE0_ALIGNMENT.md` §2–3 und `AP_DOMAIN_RULES.md`.

**Phase-3-Bundle (AP-Parity):** In `FINANCE_FOLLOWUP_WORKFLOW_PHASE1_BUNDLE.md` **bewusst nicht** umgesetzt — gesonderte Produkt-/Persistenz-Entscheidung nötig, bevor AP dieselbe Saved-View-Oberfläche wie Receivables erhält.
