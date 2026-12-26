# Finance — Steering / Management Layer — Phase-1-Implementierung (FSML1)

**Version:** 1.0  
**JSON:** `finance_steering_management_layer_phase1_implementation.json`  
**Alignment:** `FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md` (Option A — Finance Executive Dashboard)

---

## Kanonische Executive-Fläche

| Aspekt | Festlegung |
|--------|------------|
| **Route** | `/dashboard/finance/central-steering` (`Routes.finance.centralSteering`) — **keine** zweite parallele Dashboard-Hauptseite |
| **Navigation** | `FINANCE_NAV_TREE_CORE_ORDER` / Sidebar-Label `finance.navigation.centralSteering` → „Finance executive dashboard“ |
| **Datenkern** | `loadCentralSteeringData` (`finance-central-steering-service.ts`) + `loadFinanceTrendComparisonPageData` (`finance-trend-comparison-loader.ts`) |
| **Query-Mapping** | `centralSteeringQueryToFinanceSteeringQuery` (`finance-trend-comparison-query.ts`) — Bewegungsfenster + optional `grain` für Trendpanel |

---

## Scope Basic (geliefert)

- **KPI-Leiste:** AR offen (Summe), AP offen (Bestand), Cash-In (Zeitraum), Cash-Out ausgeführt (Läufe) — aus `CentralSteeringData`, keine neuen Quellen.
- **Trend-/Vergleichspanel:** Metrik A — Cash-In-Zeitreihe (`FinanceSteeringTrendPanel`, `getPaymentInflowBuckets`); Metrik B — ausgeführte Outflow-Serie (`FinanceOutflowExecutedSeriesSection`, gleiche Loader wie `trend-comparison`).
- **Globale Filter:** `asOf`, `procFrom`/`procTo`, `customer`, `vendorId`, `legalEntityId`, `apStatus` (bestehendes `CentralSteeringQuery`); **neu:** `grain` (week|month) für eingebettetes Trendpanel.
- **Summary-Module:** AR, AP, Cash-In, Cash-Out, Spesen (unveränderte Logik); **neu:** Mahn-/Collections-Kontext mit Deep-Links zu Dunning-Liste und Open Items (überfällig).
- **Deep-Links:** zu Open Items, AP, Payments, Vendor Runs, Reporting, Spesen, Trend & Vergleich (Vollseite); FSML2 schärft kanonische Query-Vorbelegungen über `central-steering-drilldowns.ts` (siehe [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md)).

---

## Plus / später (nicht implementiert)

- Gespeicherte Steering-Ansichten, erweiterte Drilldowns über mehrere Ebenen, zusätzliche Metrikfamilien — nur in UI-Hinweis `financeCentralSteering.basicVsPlusNote` und Phase-0-Contract erwähnt.

---

## Explizit out of scope (Phase 1)

Wie im Implementierungs-JSON: kein Forecast-Kern, kein Budget-vs-Ist, keine Governance-Erweiterung, keine operative Vollbearbeitung auf dieser Seite, keine neue AP/Receivables-Domainlogik, kein globales BI/Export-System.

---

## Technische Artefakte

| Artefakt | Rolle |
|----------|--------|
| `src/components/finance/CentralSteeringExecutiveDashboard.tsx` | KPI-Leiste + eingebettetes Trend-/Outflow-Panel |
| `src/lib/finance/finance-trend-comparison-query.ts` | `centralSteeringQueryToFinanceSteeringQuery`, `financeSteeringQueryToCentralSteeringQuery` (inkl. `trendGranularity`) |
| `src/lib/finance/central-steering-query.ts` | Optionales URL-Feld `grain` |
| `src/lib/finance/finance-trend-comparison-query.test.ts` | Tests für Mapping |

---

## Verifikation

| Prüfung | Erwartung |
|---------|-----------|
| `npm run lint` | grün |
| `npm run build` | grün |
| `vitest run src/lib/finance/finance-trend-comparison-query.test.ts` | grün |

---

## Querverweise

- [FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md](./FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md) — FSML2: Polish, Drilldown-Kohärenz, formaler Abschluss des Basic-Kernblocks.
- `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` — strategische Block-Priorisierung bleibt separat; Trend-Vertiefung und Executive-Dashboard ergänzen sich über **gemeinsame** Loader, nicht über doppelte KPI-Wahrheit.
