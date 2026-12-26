# Finance — Forecast / Expected Cash Flows — Phase-1-Implementierung (FFEC1)

**Version:** 1.0  
**JSON:** `finance_forecast_expected_cashflows_phase1_implementation` v1.0  
**Alignment:** [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md) (FFEC0)  
**Closure (Polish / Boundary-Lock):** [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md) (FFEC2)  
**Scope-Contract:** `src/lib/finance/finance-forecast-expected-cashflows-phase0-scope-contract.ts`

---

## 1. Kanonische Produktfläche

| Aspekt | Festlegung |
|--------|------------|
| **Route** | `/dashboard/finance/expected-cash-flows` (`Routes.finance.expectedCashFlows`) — **keine** zweite Executive-/Steering-Hauptarchitektur |
| **Modus** | **read-only** Expected-Nuance; **kein** Forecast-Engine-UI, **keine** Budget-/Szenario-/Planungslogik |
| **Query** | `finance-expected-cash-flows-query.ts` — gleiches GET-Schema wie Central Steering (`parseCentralSteeringQuery` / `serializeCentralSteeringQuery`), **keine** zweite Filtersprache |
| **Daten** | `loadExpectedCashFlowsPageData` (`finance-expected-cash-flows-loader.ts`) — komponiert Open Items, AP-Liabilities-Steering, `listAccountsPayableItems`, Zahlungsperioden-Totals u. a. |

---

## 2. Foundation-Lesart (sichtbar in UI)

| Kontrakt-ID | Foundation-Tier | UI |
|-------------|-----------------|-----|
| `expected_ar_due_window_open_amounts` | `expected_candidate` | Badge mit **nutzerlesbarer** Expected-Nuance (nicht Roh-ID) am Zufluss-Block |
| `expected_ap_due_window_open_amounts` | `expected_candidate` | Badge am Abfluss-Block |
| `expected_planned_outflow_process_window` | `expected_limited` | Badge „eingeschränkt / Prozessfenster“ am geplanten Outflow |
| `observed_cash_in_reference` / `observed_executed_outflow_reference` | `forecast_not_supported` | Badge „Referenz / kein Forecast“ im Ist-/Referenzblock (FFEC2-Microcopy) |

Definitionen und `reasonCode`-Semantik: `src/lib/finance/finance-expected-forecast-foundation.ts`.

---

## 3. Zeit-Buckets / Filter

- **Stichtag (`asOf`)** und **Bewegungsfenster (`procFrom`/`procTo`)** steuern Bestands- vs. Prozess-Sicht wie dokumentiert (gleiche Kohärenz wie Central Steering).
- **„Buckets“** auf der Seite sind **Fälligkeits-/Offen-Scheiben relativ zum Stichtag** (überfällig / heute fällig / noch nicht fällig / ohne Datum) — **keine** automatische „nächste 7/30 Tage“-Prognose ohne separates Daten-JSON.
- **Vendor-Zahlungsläufe (Basisliste):** Deep-Link ohne Prozessfenster-Query (Zielseite unterstützt keine kompatible GET-Vorbelegung für dieses Fenster) — nur **generische** Route.

---

## 4. Deep-Links (kanonisch)

| Kontext | Ziel | Query |
|---------|------|--------|
| Open Items (allgemein, Überfällig, nicht fällig, ohne Fälligkeit) | `buildOpenItemsDrilldownHref` | `asOf`, `customer`, `dueSlice` wo nötig |
| Kreditorenliste | `buildAccountsPayableListDrilldownHref` | `asOf`, `vendorId`, `legalEntityId`, `status` |
| AP-KPI-Drilldowns (Scheiben) | `appendApAccountsPayableListContext` + `buildApKpiDrilldownUrl` | wie bestehend |
| Zahlungseingänge (Referenz) | `payments` | `date_from`, `date_to`, `status=succeeded` |
| Lieferanten-Zahlungsläufe | `vendorPaymentRuns` | Basis-Route |
| AP-Liabilities-Steering, Trend, Cash Phase 2, RvL Phase 2 | bestehende Routen | `serializeCentralSteeringQuery` |

---

## 5. Explizit nicht Teil von FFEC1

- Budget-vs-Ist, Planwerte, Jahresplanung, Finanzplanung als Kern  
- Szenario-Engine, Wahrscheinlichkeitsmodelle, manuelle Forecast-Overrides  
- Globale Treasury-/Liquiditätsplattform, globale BI-/Analytics-Plattform  
- Governance-/Approval-/Auditability-**Fortsetzung** in diesem Bundle  
- **Implizite** FSML-Wiedereröffnung — Steering bleibt separat abgeschlossen (`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`)

---

## 6. Technische Artefakte

| Artefakt | Rolle |
|----------|--------|
| `src/components/finance/FinanceExpectedCashFlowsSection.tsx` | Inflow-/Outflow-/Planned-/Referenz-Blöcke, Trust-Badges, Zeit-Bucket-Hinweis |
| `src/components/finance/CentralSteeringModuleShell.tsx` | optional `titleAccessory` (Foundation-Badge) |
| `src/app/(main)/dashboard/finance/expected-cash-flows/page.tsx` | Filterform, Deep-Link-Aufbau |
| `src/lib/finance/central-steering-drilldowns.ts` | Open-Items- und AP-Listen-Drilldowns |
| `src/i18n/messages/*.ts` | `finance.expectedCashFlows.*` inkl. FFEC1-Microcopy |

---

## 7. Verifikation

| Prüfung | Erwartung |
|---------|-----------|
| `npm run lint` | grün |
| `npm run build` | grün |
| `vitest` (optional) | `finance-expected-cash-flows-loader.test.ts` bei Foundation-/Loader-Änderungen |

---

## 8. Querverweise

- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md)  
- [`FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md`](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md) (formaler Abschluss / Boundary-Lock)  
- [`FINANCE_EXPECTED_CASH_FLOWS_UI.md`](./FINANCE_EXPECTED_CASH_FLOWS_UI.md)  
- [`FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md`](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)  
- [`FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`](./FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md)
