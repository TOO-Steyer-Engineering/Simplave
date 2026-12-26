# Finance Gap-Closure Foundation — gebündelter Block (Phase Next)

**Version:** 2026-03-26  
**JSON:** `finance_foundation_gap_closure_bundle_phase_next.json` v1.1.0 (strict Cursor bundle; gleiche `meta.name`)  
**Modus:** Foundation-/Gap-Closure — **keine** End-UI für Outflow-Zeitreihen, Forecast/Expected oder Management-Layer.

---

## Zweck

Ein **gemeinsames, testbares Regelwerk** für drei Auditstränge:

1. **Outflow Time-Series** — Bucket-Verträge, erste Serien-Kandidaten-Metrik, Multi-Currency-Summenregel, Scope-Lücke Run-Welt.
2. **Expected vs. Forecast** — Begriffsschichten, Expected-Metrik-Verträge, Zeitachsen/Unsicherheit.
3. **Management Layer** — erlaubte Verdichtung vs. verbotene Top-Level-Konzepte, Modulrollen, Filterrollen.

**Code (typisiert):**

| Datei | Inhalt |
|-------|--------|
| `src/lib/finance/finance-outflow-time-series-foundation.ts` | Metrik-Tiers (`classifyOutflowTimeSeriesMetric`), Achsen/Granularität (`evaluateOutflowSeriesAxisGranularityPolicy`), Scope-Claims, MC-Guards, Verdichtungsverbote — **kein** UI/Loader; siehe `finance_outflow_time_series_foundation_implementation.json` v1.0.0 |
| `src/lib/finance/finance-expected-forecast-foundation.ts` | Foundation-Tiers (`expected_candidate` / `expected_limited` / `forecast_not_supported`), Kontrakt-Zeitachsen, Terminology-Guards, MC/Scope; `finance_forecast_expected_cash_flows_foundation_implementation.json` v1.0.0 |
| `src/lib/finance/finance-management-layer-foundation.ts` | Modulrollen + `MANAGEMENT_ROLE_SURFACE_RULES`, `managementModuleSurfaceDescriptor`, Verdichtungs-Intents (inkl. Phase-2-/Verbots-Konzept), Filter-Claims (`evaluateManagementFilterContextClaim`), IA-Prinzipien; `MANAGEMENT_ENTRY_ROUTE_PRIORITY` = `FINANCE_VERTICAL_CORE_ORDER`; `finance_management_layer_phase_2_foundation_implementation.json` v1.0.0 |
| `src/lib/finance/finance-gap-closure-foundation.ts` | Re-Export des Bundles |
| `src/lib/finance/cash-flow-foundation.ts` | Verweis auf Outflow-Zeitreihen-Foundation (Zeitanker/Abgrenzungen) |

**Tests:** `src/lib/finance/__tests__/finance-gap-closure-foundation.test.ts`

---

## Querverweise

- [FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md](./FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md)
- [FINANCE_FORECAST_EXPECTED_CASH_FLOWS_AUDIT.md](./FINANCE_FORECAST_EXPECTED_CASH_FLOWS_AUDIT.md)
- [FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md](./FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md)
- [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md) (bestehende Trend-/Vergleichs-Foundation)
- [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md)

---

## Bewusst offen (kein Widerspruch)

- **Generische Trend-Foundation vs. Outflow-Spezialpfad:** `isGranularityAllowedForTrendMetric` ist **nicht** „alles wie Cash-In“. **`cash_out_executed`** ist mit `evaluateOutflowSeriesAxisGranularityPolicy` ausgerichtet (**Tag/Woche/Monat** in der Foundation-API erlaubt; der Trend-Hub-URL-Filter liefert derzeit **Woche/Monat** wie `finance-steering.ts`). **`planned_outflow`** und **`expenses_recorded`** bleiben in dieser API **ohne** zentrale Balken-Serie (`allowed: false` mit ausgewiesenem `reasonCode`).
- **Implementierter Spezial-Loader:** `loadExecutedOutflowTimeSeriesForTrend` in `finance-outflow-time-series-loader.ts` liefert die **einzige** zentrale Outflow-Balken-Serie für **`cash_out_executed`** (`executed_at`) — bewusst **nicht** identisch mit dem Cash-In-Central-Steering. Weitere Metriken folgen nicht automatisch derselben Serienform; das Outflow-Foundation-Bundle beschreibt Tiers, Zeitanker und Verbote (keine Vermischung auf einer unbeschrifteten Achse).

---

## Nächste Schritte (nach JSON)

Strikte Implementierungs-JSONs für Outflow Time Series, Expected/Forecast und Management Layer — **nach** diesem Foundation-Stand.
