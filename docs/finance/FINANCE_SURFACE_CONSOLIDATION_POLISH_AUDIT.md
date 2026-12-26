# Finance Surface — Konsolidierung / Polish (Umsetzung)

**Version:** 2026-03-26  
**Modus:** UI-/IA-/Polish-Block gemäß `finance_surface_consolidation_polish_implementation.json` — **keine** neuen Finance-KPIs oder Forecast-Features.

## Single Source of Truth: Kern-Reihenfolge

| Konstante | Bedeutung |
|-----------|-----------|
| `FINANCE_NAV_TREE_CORE_ORDER` (`finance-core-nav.ts`) | **Sidebar „Finanzkern“** — inkl. Expected cash positioning und Management Layer Phase 2 **nach** Trend & Vergleich, vor RvL Phase 2, Cash Phase 2, Übersicht. |
| `FINANCE_VERTICAL_CORE_ORDER` | **Fünf** Routen für Vergleichsmodule + Übersicht (Tests, `isFinanceCoreRoute`, `MANAGEMENT_ENTRY_ROUTE_PRIORITY`). **Ohne** Expected/Management — bewusst. |

**Bewusste Abweichung:** Die Management-Seite listet Primary-Links in der Reihenfolge der fünf Kernrouten; die Sidebar zeigt zusätzlich Expected und Management als read-only/Navigations-Einstieg (`foundation_support` / `management_entry_candidate`).

## Konsolidierte UI-Muster

- **`FinanceBoundaryCallout`**: einheitliche Varianten `boundary` | `mixedCurrency` | `noDueDate` | `neutralInfo` | `context` für Callouts (u. a. Expected Cash Flows, Outflow-Zeitreihe).
- **`finance-ui-patterns.ts`**: `FINANCE_KPI_CARD_CLASS` / `FINANCE_KPI_CARD_WARNING_CLASS` für KPI-Karten (Central Steering, RvL Phase 2, Expected Cash Flows).

## Filter-/Query-Hinweise

- **Central steering** & **Expected cash flows**: `filtersQueryCoherenceHint` — gleiche GET-Struktur; `asOf`/`procFrom`/`procTo`; Scope nur wo modulunterstützt.
- **Trend & comparison**: `filters.queryCoherenceHint` — Verknüpfung zu Phase 2/Central steering; `asOf` = Fensterende bei Links aus dem Trend-Query.

## Management Layer

- Keine Anzeige roher `reasonCode` unter Primary-Links; stattdessen lokalisierte **entryRoleLinePrimary** / **entryRoleLineSecondary**.
- Filter-Panel: **filterPanelSelfNote** statt technischer Route-Zeile.

## Link-Matrix (Kopfzeilen)

- **Central steering**: Reihenfolge der Header-Links an Sidebar angeglichen: Expected → Management → RvL → Cash Phase 2.

## KPI-Block — Querabgleich (Boundary / Copy / Drilldown)

**Ziel:** Gleiche **Erwartung** an Query-Weitergabe und Boundary-Ton über die Kernflächen hinweg — ohne neue Features.

| Fläche | Drilldown mit Fenster-Query | Hinweis in UI/Doku |
|--------|------------------------------|--------------------|
| Central Steering | Teilweise (modulabhängig) | `filtersQueryCoherenceHint` |
| Trend & Vergleich | Zahlungseingänge ja; Vendor/Spesen nein | `outflowPolish.drilldownNote` |
| Expected Cash Flows | Links serialisiertes `CentralSteeringQuery` | `mcBanner`, keine Forecast-Behauptung |
| Management Layer Phase 2 | Primary-Links + `entryRoleLine*` | kein roher `reasonCode` |
| Snapshot Bundle | Payments-Liste `date_from`/`date_to`; vollständige Parität zu Trend-Query für Trend-Link | `FinanceSnapshotBundleSection` nummerierte Referenzliste |

**Exportstrang:** `FINANCE_CSV_EXPORT_BOUNDARIES.md` + `docs/internal/exports_audit.md` — Payments-CSV/Excel ohne Spalten-Drift (`financePaymentsLedgerRowsFromDb`).

## Verknüpfte Doku

- `CENTRAL_STEERING_PHASE_1.md`, `FINANCE_TREND_COMPARISON_PANEL.md`, `FINANCE_EXPECTED_CASH_FLOWS_UI.md`, `FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md`, `FINANCE_SNAPSHOT_BUNDLE.md`
- `FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md` (Abschlussaufzeichnung), `FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md` (Reporting/Management/Snapshot-Spiegel)
