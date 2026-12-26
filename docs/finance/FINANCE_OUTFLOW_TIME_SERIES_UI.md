# Outflow Time Series — sichtbare UI (Trend & Vergleich)

**Version:** 2026-03-26  
**JSON:** `finance_outflow_time_series_ui_implementation.json` v1.0.0  
**Ort:** `/dashboard/finance/trend-comparison` — Erweiterung des bestehenden Hubs (keine separate globale Finance-Seite).

---

## Gezeigte Metrik

- **`cash_out_executed`** — nur `vendor_payment_run_items` mit `execution_status = executed`, Bucket nach **`executed_at`** (UTC).
- **Granularität:** Woche oder Monat — identisch zu den Cash-In-Trend-Filtern (`grain`, `from`, `to`). Die generische Foundation `isGranularityAllowedForTrendMetric` erlaubt für `cash_out_executed` zusätzlich **Tag** (Policy-Ausrichtung mit `evaluateOutflowSeriesAxisGranularityPolicy`); der Hub-URL liefert derzeit nur `week`/`month` wie `finance-steering.ts`.
- **Allowlist / Blocklist (Audit):** eine zentrale Balken-Serie nur für executed; **kein** gemeinsames Chart mit `planned_outflow` oder `expenses_recorded` — geplanter Outflow: eigener Block (`FinanceTrendPlannedOutflowSection`, `created_at`, Prozessfenster); Kontext-KPIs unter executed mit eigenen Ankern (Referenz, nicht aus Balken abgeleitet).

## Code

| Bestandteil | Pfad |
|-------------|------|
| Loader | `src/lib/finance/finance-outflow-time-series-loader.ts` |
| Einbindung | `src/lib/finance/finance-trend-comparison-loader.ts`, `src/app/(main)/dashboard/finance/trend-comparison/page.tsx` |
| UI-Section executed | `src/components/finance/FinanceOutflowExecutedSeriesSection.tsx` |
| UI-Section planned (Fenster, kein Balken-Chart) | `src/components/finance/FinanceTrendPlannedOutflowSection.tsx` |
| Bucket-Hilfe (UTC) | `steeringBucketKeyForUtcDate` in `src/lib/finance/finance-steering.ts` |

## FTOG1 (Trend/Outflow Gap Closure)

- **Abschluss ohne Datenexpansion:** Lange Foundation-Erklärung und Nav-Hinweis zu Vendor Payment Runs — siehe [FTOG1_FINANCE_TREND_OUTFLOW_GAP_CLOSURE.md](./FTOG1_FINANCE_TREND_OUTFLOW_GAP_CLOSURE.md). Mapper: `outflow-trend-scope-ui.ts`, i18n-Key `finance.trendComparison.outflowSeries.scopeGapFoundation`.

## Grenzen (sichtbar im UI)

- **Scope:** Zahlungen außerhalb von Vendor Payment Runs sind **nicht** in der Serie — siehe Foundation-Code `OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS`.
- **Multi-Currency:** Gemischte Währungen im Fenster → Balken nur für die **dominante** Währung nach Volumen; kein stilles Addieren über ISO-Codes (Foundation-Regel).
- **Keine** Totalitätsbehauptung „gesamter Bank-Cash-Out“.

## Drilldowns

- **Zahlungseingänge (Primärtrend):** `financeSteeringQueryToPaymentsListHref` — Bewegungsfenster als `date_from` / `date_to` auf der Zahlungsliste.
- **Vendor Payment Runs, Reporting, Spesenbelege:** Standardlisten der jeweiligen Module; **kein** automatisches Setzen des Trend-Fensters in der URL (kein Seitenkontrakt). Grenze ist in der UI über `finance.trendComparison.outflowPolish.drilldownNote` beschrieben — nicht abschwächen.

## Abschlussstatus (Reifegrad)

- UI-Struktur: Outflow-Bereich unter `finance.trendComparison.outflowPolish` mit gemeinsamer **H2** + `aria-labelledby` (`finance-trend-outflow-heading`); **Modulrollen-Badges** (`outflowSeries.moduleRole`, `plannedOutflowBlock.moduleRole`, `comparison.moduleRole`, `outflowPolish.contextKpiModuleRole`) machen executed / planned / Kontext-Vergleich ohne gemeinsame Outflow-Achse lesbar; executed/planned/getrennte Drilldown-Fußnote — siehe [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md) Abschnitt „Outflow-Abschnitt & Drilldown-Erwartung“.

## Querverweise

- [FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md](./FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md)  
- [FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md](./FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md)  
- [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md)  
- [FINANCE_TREND_COMPARISON_PANEL.md](./FINANCE_TREND_COMPARISON_PANEL.md)
