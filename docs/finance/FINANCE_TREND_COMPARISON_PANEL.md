# Finance Trend & Comparison Panel (Umsetzung)

**Route:** `Routes.finance.trendComparison` → `/dashboard/finance/trend-comparison`  
**Code:** `src/app/(main)/dashboard/finance/trend-comparison/page.tsx`  
**Query:** `src/lib/finance/finance-trend-comparison-query.ts` (GET, gleiche Keys wie `parseFinanceSteeringQuery`; bei Links zu Central steering/Phase 2 ist `asOf` = Fensterende `to`)  
**Filter-Copy:** `finance.trendComparison.filters.queryCoherenceHint` (UI) — siehe [FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md](./FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md).  
**Loader:** `src/lib/finance/finance-trend-comparison-loader.ts`  
**Foundation:** `docs/finance/FINANCE_TREND_COMPARISON_FOUNDATION.md`, `src/lib/finance/finance-trend-comparison-foundation.ts`  
**KPI-Block / Abschluss:** `docs/finance/FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`

---

## Zweck

Sichtbarer, modularer **Management-Einstieg** für:

1. **Primärtrend:** Cash-In **executed** (`finance_payments.paid_at`) — Wochen-/Monats-Buckets wie `finance-steering.ts` / `FinanceSteeringTrendPanel`.
2. **Outflow executed:** Balken-Serie nur `cash_out_executed` (`FinanceOutflowExecutedSeriesSection`).
3. **Geplanter Outflow:** separater Block `FinanceTrendPlannedOutflowSection` — Fenstersumme `created_at`, kein gemeinsames Diagramm mit executed; Boundary-Callout.
4. **Vergleichsstreifen (kein Kombi-Chart):** Vier **getrennte** KPI-Zellen für dasselbe Prozessfenster wie Phase 2 (Cash-In-Summe, Cash-Out, geplant, Spesen) — Datenquelle `loadCashInVsCashOutPhase2Data`; Foundation-Paar `cash_in_vs_cash_out`.
5. **Navigation:** Verweise auf `cash-in-vs-cash-out-phase-2` und `receivables-vs-liabilities-phase-2` mit serialisiertem `CentralSteeringQuery` (`asOf` = Enddatum des Trendfensters, `procFrom`/`procTo` = Trend `from`/`to`).

**Explizit ausgeschlossen:** Forecast, Saved Views, Netto-/Saldo-/Coverage-/Ratio-/Working-Capital-KPIs, einheitliches Diagramm über unterschiedliche Metrik-/Zeitanker-Typen.

---

## Module (IA)

**Rollen (Allowlist):** `executed` = Balken-Zeitreihe nur `cash_out_executed`; `planned` = separater Block ohne zweite Balken-Serie; `context`/`reference` = KPI-Karten und Vergleichsstreifen (Fenster-Summen, gemischte Zeitanker — **kein** gemeinsames Diagramm).

| Modul | Rolle | Metriktyp | Zeitanker | Granularität | Grenzen | Drilldown |
|-------|-------|-----------|-----------|--------------|---------|-----------|
| Primärtrend | — | executed_movement | `paid_at` | Woche/Monat (URL `grain`) | Keine Vollständigkeitsbehauptung Bank | Zahlungseingänge (`date_from`/`date_to`) |
| Outflow executed | **executed** | executed_movement | `executed_at` | Woche/Monat (wie Filter) | Vendor-Run-Scope, MC | Runs / Reporting / Spesen |
| Geplanter Outflow (Block) | **planned** | process_movement | `created_at` | Fenstersumme | Nicht Ausführung, kein Forecast | Runs / Reporting |
| Kontext-KPIs unter executed | **context** | gemischt | je KPI | Fenster | separate Anker | siehe Fußnote |
| Vergleichsstreifen | **context** | siehe Phase-2-Doku | `paid_at` / `executed_at` / `created_at` / `expense_date` | Fenstersummen | Asymmetrie, Boundary-Text | Vollseite Phase 2 |
| Nav-Karten | — | — | — | — | RvL: Multi-Currency, Aging | Phase-2-Routen |

---

## Filter

- **Global teilbar:** `from`, `to`, `grain` (Primärtrend + Prozessfenster für verlinkte Phase-2-URLs).
- **Modulbezogen:** `customer`, `rec_status` (Receivables-Pfad für Cash-In), `pay_status` — siehe Hinweisbox auf der Seite.

---

## Outflow-Abschnitt & Drilldown-Erwartung (Polish)

- **Gruppierung:** gemeinsame Überschrift und Einleitung für executed + planned (`finance.trendComparison.outflowPolish.*`).
- **Modulrollen:** Kurzzeilen oberhalb executed/planned und vor dem Vergleichsstreifen (`moduleRole` / `contextKpiModuleRole`) — Allowlist-sprachlich: nur executed hat Balken-Serie; planned und Vergleichsstreifen sind getrennt beschriftet.
- **Kontext-KPIs** unter der executed-Serie: eigene Zwischenüberschrift + Referenz-Badge (`contextKpiModuleRole`); Drilldown-Zeile mit Fußnote zum URL-Verhalten.
- **Zahlungseingänge:** `financeSteeringQueryToPaymentsListHref` übergibt `date_from` / `date_to` — konsistent mit dem gewählten Fenster.
- **Vendor-Runs / Reporting / Spesen:** Basis-Routen ohne Trend-Fenster-Query (Listen werten das derzeit nicht aus); die **Grenze** steht in `outflowPolish.drilldownNote`, nicht versteckt.

---

## Reifegrad-Kohärenz (KPI-Block)

- **Zentralsteuerung / Trend / Expected / Management / Snapshot:** gleiche Query-Familien wie in [FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md](./FINANCE_SURFACE_CONSOLIDATION_POLISH_AUDIT.md) (Filter-Hinweise, Link-Matrix); keine neue Navigation.
- **Drilldowns:** Zahlungseingänge mit Fenster-Query; Vendor-/Spesen-Listen ohne automatisches Fenster — einheitlich benannt in `outflowPolish.drilldownNote`.

## Querverweise

- [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md)
- [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md)
- [RECEIVABLES_VS_LIABILITIES_PHASE_2.md](./RECEIVABLES_VS_LIABILITIES_PHASE_2.md)
- [CENTRAL_STEERING_PHASE_1.md](./CENTRAL_STEERING_PHASE_1.md)
