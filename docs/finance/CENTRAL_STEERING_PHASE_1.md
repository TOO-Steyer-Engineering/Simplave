# Finance Central Steering — Phase 1

## Zweck

Eine **modulare** Übersichtsseite (`/dashboard/finance/central-steering`), die **nebeneinander** belastbare Kennzahlen aus getrennten Quellen zeigt — **ohne** gemeinsame Netto-Liquidität, **ohne** Forecast/Saved Views/Plus-Themen.

Siehe auch: [CENTRAL_STEERING_AR_VS_AP_PHASE_1_AUDIT.md](./CENTRAL_STEERING_AR_VS_AP_PHASE_1_AUDIT.md), [OPEN_ITEMS_DEFINITION.md](./OPEN_ITEMS_DEFINITION.md), [AP_KPI_DEFINITIONS.md](./AP_KPI_DEFINITIONS.md), [AP_OUTFLOW_DEFINITION.md](./AP_OUTFLOW_DEFINITION.md), [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md), [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md) (Trend-/Vergleichs-Regeln, kein Panel), [FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md](./FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md) / `finance-management-layer-foundation.ts` (Management-Foundation ohne zusätzliche UI-Schicht).

## Route

- **UI:** `src/app/(main)/dashboard/finance/central-steering/page.tsx`
- **Konstante:** `Routes.finance.centralSteering` in `src/lib/routes.ts`
- **Trend & Vergleich (Hub, Foundation):** `Routes.finance.trendComparison` → `src/app/(main)/dashboard/finance/trend-comparison/page.tsx` — siehe [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md)
- **Phase-2-Vergleich (asymmetrisch, keine Netto-KPI):** `Routes.finance.cashInVsCashOutPhase2` → `src/app/(main)/dashboard/finance/cash-in-vs-cash-out-phase-2/page.tsx` — siehe [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md)

## Informationsarchitektur & Navigation (Polish)

- **Vertikalbaum:** Zwei Blöcke unterhalb von Finanz-Routen, die zur **Vertrieb**-Gruppe gehören:
  1. **„Finanzkern“** (`finance.navigation.financeCore`): Reihenfolge wie `FINANCE_NAV_TREE_CORE_ORDER` — Zentrale Steuerung, Trend & Vergleich, Expected cash positioning, Management Layer Phase 2, Phase-2-Vergleiche, dann **Finanzübersicht** (`Routes.finance.root`).
  2. **„Vertrieb“** (`finance.navigation.sales`) mit Unterzeile: Angebote, Aufträge, Rechnungen, Listen — **ohne** erneute Einträge für Übersicht/Steuerung.
- **Aktiver Nav-State:** unverändert über `VerticalTreeNav` / `usePathname` (exakte Route oder Subpfad).
- **Reihenfolge-Konstanten:** `src/lib/finance/finance-core-nav.ts` — `FINANCE_NAV_TREE_CORE_ORDER` (Sidebar „Finanzkern“ inkl. Expected/Management), `FINANCE_VERTICAL_CORE_ORDER` (fünf Kernrouten für Tests/Set). Siehe [FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md](./FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md).

## UI-Polish (Kurz)

- **Kopfbereich:** dauerhafter Grundsatz (modulare Quellen) visuell getrennt von **Phase-1-Grenzen** (Callout).
- **Filter:** gruppiert in Bestand (Stichtag), Bewegungszeitraum und Kontextfilter; Kurztexte zur Semantik.
- **Module:** gemeinsame Hülle `CentralSteeringModuleShell` (Snapshot vs. Bewegung) mit einheitlicher Titelzone und CTA-Fußzeile.
- **Leerstände:** Hinweise bei leerem Snapshot oder leerem Bewegungszeitraum (Null ≠ Fehler).

## Loader / Komposition

- **`src/lib/finance/finance-central-steering-service.ts`** — ruft nur bestehende Services auf:
  - **AR:** `listOpenItems` (optional `evaluationDate` = URL-`asOf`) → `computeArSnapshotFromItems`
  - **AP-Bestand, Cash-Out geplant/ausgeführt, Spesen:** `loadApLiabilitiesSteeringData` (unverändert)
  - **Cash-In:** `getPaymentPeriodTotals` aus `finance-steering.ts` (`finance_payments`, Zeitraum = `procFrom`/`procTo`)

## URL-Parameter

- **`src/lib/finance/central-steering-query.ts`** erweitert `parseApLiabilitiesSteeringQuery` um **`customer`** (UUID) für AR-Open-Items und Zahlungseingänge.
- Bestehende AP-Keys: `asOf`, `procFrom`, `procTo`, `vendorId`, `legalEntityId`, `apStatus`.

## Module — Quelle, Semantik, Grenzen

| Modul | Quelle | Semantik | Grenze / Hinweis |
|-------|--------|----------|------------------|
| AR Snapshot | `finance_invoices` + `finance_payments` (über `listOpenItems`) | Offen, fällig am Stichtag, überfällig, optional noch nicht fällig | Kein AP-/Cash-Out-Bezug |
| AP Snapshot | `finance_accounts_payable` (über AP-Service) | Offene Verbindlichkeiten, heute fällig, überfällig, nicht fällig, Aging | Kein Run/Spesen als Bestand |
| Cash-In | `finance_payments` | Summe/Anzahl erfolgreicher Zahlungen im Prozessfenster | Kein AP/Expense |
| Cash-Out | `vendor_payment_run_items` | Geplant: pending/submitted mit Fenster auf **`created_at`**; Ausgeführt: **`executed_at`** im Fenster | **Nur** Lauf-basiert; keine vollständige Bankabdeckung |
| Expenses Recorded | `finance.expense_receipts` | Belege im Fenster | Nicht Cash-Out, nicht AP-Bestand |

## Drilldowns

- Open Items, Accounts Payable (mit KPI-/Aging-Kontext), Zahlungseingänge (Datumsfenster), Vendor Payment Runs, Vendor Payment Reporting, Expense Receipts — wie auf der Seite verlinkt.

## Tests

- `src/lib/finance/__tests__/central-steering-query.test.ts` — Parse/Serialisierung
- `src/lib/finance/__tests__/finance-central-steering-service.test.ts` — AR-Snapshot-Aggregation
- `src/lib/finance/__tests__/finance-core-nav.test.ts` — Reihenfolge Finanzkern-Navigation
