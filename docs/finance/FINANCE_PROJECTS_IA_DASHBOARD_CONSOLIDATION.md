# Finance & Projects IA — Dashboard-KPI-Verdichtung

## Zielbild (Stand 2026-07-16)

- **Finance steering** (`/dashboard/finance/steering`) ist die zentrale Fläche mit drei Ansichtsmodi: `analysis` (Single-View), `modules` (ehem. Executive), `snapshot` (ehem. Snapshot Bundle).
- **Finanzübersicht** (`/dashboard/finance`) liefert modulare KPIs und den Cash-In-Trend.
- **Finanzkern-Sidebar (4 Leaves):** Finanz-Steuerung, Cash-Position, Forderungen vs. Verbindlichkeiten, Einzahlungen vs. Auszahlungen.
- Legacy-Routen (`central-steering`, `trend-comparison`, `snapshot-bundle`, `management-layer-phase-2`) leiten per Redirect auf `/steering` um.

## Routenrollen (Kurz)

| Route | Rolle |
| --- | --- |
| `/dashboard/finance` | Übersichts-KPIs, Einstiegs-Streifen → Steering, Forecast-Hinweis → Steering |
| `/dashboard/finance/steering` | Primäre Analysefläche |
| `/dashboard/finance/central-steering` | Deep Dive (Executive), Banner + Link zurück zu Steering |
| `/dashboard/finance/trend-comparison` | Deep Dive (Trend-Hub), Banner + Link zurück zu Steering |
| `/dashboard/finance/management-layer-phase-2` | IA-Karte: Primary = Übersicht + Steering; Block „Deep dives“ = Central + Trend |
| `/dashboard/projects` | Hub-Streifen: überfällige offene Meilensteilen, pending `finance_invoice_project_approvals`; Links zu Meilenstein-Report und Finance steering |

## Navigation

- `FINANCE_NAV_TREE_CORE_ORDER` / `FinanceSectionTree`: Übersicht und Steering oben; Central/Trend unten mit Labels **„… (Deep Dive)“** (`finance.navigation.treeCentralSteeringDeepDive` / `treeTrendComparisonDeepDive`).
- `FINANCE_VERTICAL_CORE_ORDER` / `MANAGEMENT_ENTRY_ROUTE_PRIORITY`: gleiche inhaltliche Priorität ohne Expected/Management-Einträge in der vertikalen Kernliste.

## Legacy / Redirects

- Keine neuen Redirects in diesem Paket: bestehende URLs für Central steering und Trend bleiben gültig; IA wird über Reihenfolge, Labels und Hinweisbanner gesteuert.

## Technische Anker

- `MANAGEMENT_MANAGEMENT_ENTRY_HUB_ROUTES`: `[root, steering]`
- `MANAGEMENT_DEEP_DIVE_HUB_ROUTES`: `[centralSteering, trendComparison]`
- `loadProjectsHubDashboardKpis`: `project_milestones` (offen, Fälligkeit vor heute, UTC-Datum), `finance_invoice_project_approvals` (`approval_state = pending`)
- `financeSteeringQueryToApLiabilitiesSteeringQuery`: gleiches Fenster wie Trend/Steering für ausgeführten Abfluss auf der Übersicht
