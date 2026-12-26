# Finance Snapshot Bundle — read-only Referenzseite

**Version:** 2026-03-26  
**Route:** `Routes.finance.snapshotBundle` → `/dashboard/finance/snapshot-bundle`  
**JSON:** `finance_snapshot_bundle_implementation.json` v1.0.0 · Polish/Print: `finance_snapshot_bundle_polish_print_pass_implementation.json` v1.0.0

## Zweck

Eine **read-only** Referenz-/Print-orientierte Seite, die **bestehende** Kennzahlen aus **Central Steering**, **Trend & Vergleich** (inkl. Phase-2-Fensterzellen) und **Expected Cash Flows** **abschnittsweise** wiederholt — **ohne** neue KPI-Berechnung, **ohne** Cross-Domain-Netto-Zeile, **ohne** Forecast-/WC-/Ratio-Behauptungen.

## Query / Loader

| Datei | Rolle |
|-------|--------|
| `src/lib/finance/finance-snapshot-bundle-query.ts` | `CentralSteeringQuery` + `grain` (Trend-Körnung) |
| `src/lib/finance/finance-snapshot-bundle-loader.ts` | `loadCentralSteeringData`, `loadFinanceTrendComparisonPageData`, `loadExpectedCashFlowsPageData` parallel |

Trend-Links nutzen **`serializeFinanceTrendComparisonQuery`** (from/to/grain); übrige Links **`serializeFinanceSnapshotBundleQuery`** (asOf, procFrom, procTo, Kontext).

## IA

- Eintrag in **Finanzkern-Sidebar** (`FINANCE_NAV_TREE_CORE_ORDER`) nach Management Layer Phase 2.
- Header-Link von **Management Layer Phase 2** zur Snapshot-Seite.

## Grenzen

- Keine Management-Gesamtwahrheit; sichtbare **Boundary-** und **Asymmetrie-**Callouts.
- Browser-**Druck** als einfache PDF-/Papier-Referenz — keine PDF-Engine im Repo.

## Print-/Lesbarkeits-Polish (Surface only)

- Abschnitte **1.–4.** nummeriert; Trend-Phase-2-Zellen mit beschreibenden Labels (ISO je Zeile) statt nur Währungscode.
- **Druck:** Schnellnavigation und Filterformular ausgeblendet (`print:hidden`); Snapshot-Inhalt in einer `role="region"` mit `aria-label`; Hauptblöcke (Print-Hinweis, Central, Trend, Expected, Referenzliste) jeweils in `print:break-inside-avoid`-Wrapper; KPI-Karten `break-inside-avoid`; Boundary-Callouts druckfreundliche Kontraste.
- Referenzliste der Drilldowns als **nummerierte** `<ol>`; konsistente Link-Stile inkl. Druck.
- **Lesereihenfolge:** (0) Print-Hinweis → (1) Central → (2) Trend-Fenster → (3) Expected → (4) Referenzlinks — entspricht der vertikalen Reihenfolge in `FinanceSnapshotBundleSection.tsx`.

## Querverweise

- [FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md](./FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md)
- [CENTRAL_STEERING_PHASE_1.md](./CENTRAL_STEERING_PHASE_1.md)  
- [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md)  
- [FINANCE_EXPECTED_CASH_FLOWS_UI.md](./FINANCE_EXPECTED_CASH_FLOWS_UI.md)
