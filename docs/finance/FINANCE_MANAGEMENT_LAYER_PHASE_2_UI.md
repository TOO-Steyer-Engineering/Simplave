# Management Layer Phase 2 — sichtbare Einstiegs-UI

**Version:** 2026-03-26  
**Foundation:** `finance-management-layer-foundation.ts`, `FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md`  
**Route:** `/dashboard/finance/management-layer-phase-2`

## Zweck

Priorisierte **Navigation** zu bestehenden Finance-Hubs — **keine** aggregierte Management-KPI, **kein** Cross-Domain-Netto, **keine** Forecast-/WC-/Ratio-Logik.

## Struktur (sichtbare Module)

| Modul | Inhalt | Modulrollen (Foundation) |
|-------|--------|---------------------------|
| **management_entry_overview** | Central Steering, Trend & Vergleich, Finanzübersicht (`root`) | `management_entry_candidate` / `top_level_primary` |
| **Read-only Positionierung** | Expected Cash Flows — eigener Unterblock, gestrichelte Karte | `foundation_support` / `linked_drilldown_only` |
| **management_specialist_navigation** | Receivables vs Liabilities Phase 2, Cash-In vs Cash-Out Phase 2 | `comparison_specialist` / `secondary_comparison` |
| **management_operational_followups** | Open Items, Payments, AP-Liste, **AP/Liabilities Steering**, Vendor Payment Runs | `operational_drilldown` |
| **IA-Prinzipien** | Kurze Nutzersätze (keine `reasonCodes` als UI-Text) | `MANAGEMENT_NAVIGATION_IA_PRINCIPLES` |
| **management_filter_scope_guidance** | Globale Koordination (`as_of`, `movement_window`) vs. modulbezogene Keys — **beschriftet** in Nutzersprache, nicht als Roh-Key-Liste | Trend-Foundation `FilterSurfaceRole` |

Phase-2-Vergleiche stehen **nur** unter Specialist; sie sind nicht mehr in derselben Liste wie die primären drei Einstiege (vermeidet Doppelung und falsche „Headline“-Lesart).

## Query / Loader

- `src/lib/finance/finance-management-layer-query.ts` — Central-Steering-kompatibles GET-Schema (nur koordinierende Filter).
- `src/lib/finance/finance-management-layer-loader.ts` — komponiert `MANAGEMENT_MANAGEMENT_ENTRY_HUB_ROUTES`, `MANAGEMENT_READ_ONLY_POSITIONING_ROUTES`, Specialist- und Operational-Routen; Filter-Key-Arrays aus der Foundation.

## Verknüpfungen (IA)

- **Sidebar:** `FinanceSectionTree` — `routes.ts` → `managementLayerPhase2`.
- **Cross-Links:** Central Steering und Trend & Vergleich verlinken auf diese Seite (Header); Expected Cash Flows kann optional auf Central/Management verlinken.

## Grenzen

- Keine pseudo-globalen Filter über Kunde/Lieferant/Rechtseinheit hinaus; Hinweis im Filter-Panel und in den IA-Prinzipien.
- Spezialseiten bleiben eigenständige Screens mit eigenem Boundary-Copy.
