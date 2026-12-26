# Finance Trend & Comparison — Foundation (Gap Closure)

**Version:** 2026-03-26  
**Code:** `src/lib/finance/finance-trend-comparison-foundation.ts`  
**Gebündeltes Gap-Closure (Outflow-Serien / Expected-Forecast / Management-Verdichtung, keine End-UI):** [FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md](./FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md), `src/lib/finance/finance-gap-closure-foundation.ts` — Outflow: `src/lib/finance/finance-outflow-time-series-foundation.ts`. **`isGranularityAllowedForTrendMetric`:** `cash_out_executed` ist mit dem Outflow-Spezialpfad (`evaluateOutflowSeriesAxisGranularityPolicy`) ausgerichtet (**Tag/Woche/Monat** erlaubt); `planned_outflow` / `expenses_recorded` bleiben ohne zentrale Trend-Serie (`reasonCode` wie in Outflow-Foundation). Expected-/Forecast-Nuance (Kontrakt-Tiers, Zeitachsen, keine Forecast-Engine): `src/lib/finance/finance-expected-forecast-foundation.ts`. Management-Layer-Phase-2-Foundation (Modulrollen, Verdichtungsverbote, Filter-Claims; **kein** Management-Screen): `src/lib/finance/finance-management-layer-foundation.ts` — `filterSurfaceRole` bleibt maßgeblich.  
**UI (modularer Einstieg, keine Forecast-/Netto-Logik):** [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md)  
**Grundlage:** `FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md` (Gap-Closure-JSON).

---

## 1. Zweck

Typisierte, **testbare** Regeln für:

- **Trend-Readiness** je Metrik (`trend_ready` | `trend_limited` | `trend_not_recommended`)
- **Vergleichspaare** (`allowed` | `restricted` | `forbidden` inhaltlich über Guards)
- **Zeitachse** (Stichtag vs. Bewegungsfenster) und **Granularität** (Tag/Woche/Monat vs. Snapshot)
- **Filter-Oberfläche** (`global_coordination` vs. `module_only`) ohne Pseudo-Globalität
- **Deklarative Vorbedingungen** für spätere Panel-Module (keine UI)

**Explizit ausgeschlossen:** Panel-UI, Saved Views, Forecast, Netto-KPIs, Migrationen.

---

## 2. Trendklassifikation (Auszug)

| Metrik-ID | Readiness | Kategorie | Kurzgrund (reasonCode) |
|-----------|-----------|-----------|-------------------------|
| `cash_in_executed` | trend_ready | executed_movement | `paid_at`-Buckets Woche/Monat (`finance-steering.ts`) |
| `ar_open_balance` / `ap_open_balance` | trend_limited | stock_snapshot | Nur Stichtag-Snapshots, keine zentrale Zeitreihe |
| `cash_out_executed` | trend_limited | executed_movement | Spezial-Bucket-Serie (`finance-outflow-time-series-loader`), nicht zentral wie Cash-In |
| `planned_outflow` / `expenses_recorded` | trend_limited | process_movement / evidence_expense | Fenster-Summen; keine zentrale Balken-Serie in der generischen Trend-Foundation |
| `ar_aging` / `ap_aging` | trend_limited | aging_distribution | Gleiche Bucket-Namen, andere Semantik |
| `net_cash_movement_arbitrary` | trend_not_recommended | — | Produktlich ausgeschlossen |

API: `classifyTrendReadiness(metricId)`.

---

## 3. Vergleichspaare

| Pair-ID | allowance | Boundary-Kommunikation |
|---------|-------------|-------------------------|
| `receivables_vs_liabilities` | allowed | ja (Multi-Currency, Aging) |
| `cash_in_vs_cash_out` | allowed | ja (Asymmetrie, keine Bank-Vollständigkeit) |
| `planned_outflow_vs_executed_outflow` | restricted | ja (`created_at` vs. `executed_at`) |
| `expenses_vs_executed_outflow` | restricted | ja (Beleg ≠ Bank-Ausführung) |
| `aging_ar_vs_ap` | restricted | ja (Bucket-Semantik) |

API: `evaluateComparisonPair(pairId)`.

**Guard:** `isForbiddenTrendAxisPair(kindA, kindB)` — u. a. kein gemeinsamer Trend von **stock_snapshot** mit **executed_movement** / **process_movement** ohne Trennung; kein **evidence_expense** mit **executed_movement** auf einer unbeschrifteten Achse.

---

## 4. Zeitachse & Granularität

- `timeAxisForMetricKind`: `stock_snapshot` / `aging_distribution` → `snapshot_as_of`; sonst → `movement_window`.
- `snapshotVersusMovementAxisConflict`: `true`, wenn zwei Metriken unterschiedliche Zeitachsen-Typen auf **einer** gemeinsamen Darstellung mischen würden.
- `isGranularityAllowedForTrendMetric(metricId, day|week|month)`:  
  - **Cash-In:** nur **Woche** und **Monat** erlaubt (Repo-Stand); **Tag** = nicht erlaubt.  
  - **`cash_out_executed`:** **Tag/Woche/Monat** erlaubt — ausgerichtet mit `evaluateOutflowSeriesAxisGranularityPolicy` / `finance-outflow-time-series-loader` (kein Zirkelimport in der Trend-Foundation; gleiche fachliche Regel).  
  - **`planned_outflow` / `expenses_recorded`:** nicht erlaubt als zentrale Serie (`reasonCode` in Code).  
  - **Snapshot-/Sonstige:** keine rollierende Granularität als zentrale Serie ohne weitere Services.

---

## 5. Filter-Kontext

- `filterSurfaceRole`: `as_of`, `movement_window` → `global_coordination`; `customer`, `vendor`, `legal_entity`, `ap_status` → `module_only`.
- `filterModuleDomains(key)`: zeigt, welche Domänen ein Filter höchstens trifft (z. B. `customer` → `ar`, `cash_in`).

---

## 6. Panel-Modul-Vorbedingungen

`PANEL_MODULE_PREREQUISITES` — deklarative Liste (`kpi_snapshot_strip`, `large_trend_panel`, `comparison_block`, …) mit Flags und optional `minimumComparisonRules`. **Keine** Implementierung der Module.

---

## 7. Querverweise

- [CENTRAL_STEERING_PHASE_1.md](./CENTRAL_STEERING_PHASE_1.md)
- [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md)
- [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md)
- [RECEIVABLES_VS_LIABILITIES_PHASE_2.md](./RECEIVABLES_VS_LIABILITIES_PHASE_2.md)
- [FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md](./FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md)

---

## 8. Bezug RvL-Foundation

Domänenübergreifende Währungsregeln bleiben in `receivables-vs-liabilities-foundation.ts` (`evaluateCrossDomainMinorAmountAggregation`); dieses Dokument ergänzt **Trend-/Vergleichs-** und **Zeitachsen-**Regeln.
