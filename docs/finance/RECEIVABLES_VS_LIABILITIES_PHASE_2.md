# Receivables vs Liabilities — Phase 2 (Bestandsvergleich)

**Version:** 2026-03-26  
**Route:** `/dashboard/finance/receivables-vs-liabilities-phase-2`  
**Code:** `src/lib/finance/receivables-vs-liabilities-phase-2-service.ts`, `receivables-vs-liabilities-phase-2-links.ts`, `receivables-vs-liabilities-phase-2-query.ts`

---

## 1. Zweck

Belastbare **Nebeneinanderstellung** von **Forderungsbestand** (Open Items) und **Verbindlichkeitsbestand** (Accounts Payable) zum Stichtag `asOf`, inklusive Slices **fällig / überfällig / noch nicht fällig / ohne gültiges Fälligkeitsdatum** und einer **einfachen Aging-Gegenüberstellung**.

**Explizit ausgeschlossen:** Netto-Liquidität, Working Capital, Saldo über Domänen, Cash-In/Cash-Out, Ratios, Forecasts.

---

## 2. Quellen und Zeitlogik

| Modul | Quelle | Stichtag | Drilldown |
|-------|--------|----------|-----------|
| Receivables | `listOpenItems` (`finance_invoices` + `finance_payments`) | `asOf` → `evaluationDate` | `Routes.finance.openItems` mit `asOf`, `customer`, `dueSlice`, `aging` |
| Liabilities | `getAccountsPayableAggregates` / `getAccountsPayableAgingSummary` (`finance_accounts_payable`) | `evaluationDate` = `asOf` | AP-Liste über `buildApKpiDrilldownUrl` / `buildApAgingBucketDrilldownUrl` + Kontext |

Siehe: `OPEN_ITEMS_DEFINITION.md`, `AP_OPEN_ITEMS_DEFINITION.md`, `AP_KPI_DEFINITIONS.md`.

---

## 3. Filter (URL)

Gleiches Schema wie **Central Steering** (`parseCentralSteeringQuery` / `serializeCentralSteeringQuery`):

- **asOf:** gemeinsamer Bewertungsstichtag für AR- und AP-Bestand.
- **customer:** nur **Receivables** (Kunde).
- **vendorId**, **legalEntityId**, **apStatus:** nur **Liabilities** (AP).
- **procFrom** / **procTo:** in der UI mitgeführt (Link-Kompatibilität); für diesen **Stock-only**-Screen ohne Auswirkung auf die Kennzahlen.

---

## 4. Multi-Currency

`evaluateCrossDomainMinorAmountAggregation` (Foundation) wertet die **vereinigten** Währungscodes aus AR- und AP-Zeilen aus.

- **Eine** Anzeige-Währung im Sinne der Foundation → Hinweis „single-currency display“.
- **Mehrere** Währungen → **Banner**: keine Addition von AR- und AP-Beträgen über Domänen hinweg; regionale Formatierung ersetzt keine FX-Policy.

---

## 5. Aging: Semantik

Bucket-Namen (`current`, `1_30`, …) sind **gleichlautend**, die **Bedeutung** von „current“ unterscheidet sich:

- **AR:** `computeAgingBucket` in `open-items-service` — u. a. `due_date` null oder ≥ Stichtag → `current`.
- **AP:** `accountsPayableAgingBucketForOpenLiabilityRow` — nicht überfällig und fehlendes/ungültiges `due_date` gehen in **current** / Aging gemäß AP-Regeln.

**Keine** stillschweigende Gleichsetzung von „current“ und „ohne Fälligkeit“; der Slice **no_due_date** ist separat ausgewiesen.

---

## 6. Referenzen

- `RECEIVABLES_VS_LIABILITIES_PHASE_2_AUDIT.md`
- `receivables-vs-liabilities-foundation.ts`
- `CENTRAL_STEERING_PHASE_1.md`
- [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md) (Vergleichspaar `receivables_vs_liabilities`, Trend-Foundation)
