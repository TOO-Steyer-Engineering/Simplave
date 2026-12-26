# Finance Outflow Time-Series — Repo-Audit (Foundation-Vorbereitung)

**Version:** 2026-03-26  
**Modus:** Nur Audit — **keine Implementierung** (vgl. `finance_outflow_time_series_foundation_audit.json`).  
**Projekt:** Easy_ERP  

**Quellen (Doku):** [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md), [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md), [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md), [FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md](./FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md), [AP_OUTFLOW_DEFINITION.md](./AP_OUTFLOW_DEFINITION.md), [AP_KPI_DEFINITIONS.md](./AP_KPI_DEFINITIONS.md).

---

## 1. Executive Summary

**Ist eine Outflow-Time-Series-Foundation derzeit „startklar“?**

**Antwort: Nein — nicht als repo-weite, belastbare Zeitreihen-Schicht analog zu Cash-In.**  
**Readiness: Teilweise auf Metadaten- und Fenster-Summen-Ebene.**

Im Repo existieren **klare Zeitanker** und **Fenster-Aggregationen** für `planned_outflow`, `executed_outflow` und `expenses_recorded` über `ap-liabilities-steering-service.ts` und Phase-2-Loader (`cash-in-vs-cash-out-phase-2-service.ts`). Für **`cash_out_executed`** gibt es zusätzlich einen **Spezial-Bucket-Loader** (`finance-outflow-time-series-loader.ts`, `executed_at`) — nicht identisch mit dem zentralen Cash-In-Steering, aber implementiert. Die Trend-Foundation (`isGranularityAllowedForTrendMetric`) ist für **`cash_out_executed`** mit der Outflow-Achsen-Policy ausgerichtet (Tag/Woche/Monat erlaubt); **`planned_outflow`** / **`expenses_recorded`** bleiben ohne zentrale Trend-Serie in dieser generischen API.

**Empfehlung für den nächsten Block:** Gemäß JSON **`if_not_ready`**: zuerst ein **gezieltes Gap-/Foundation-JSON** (Bucket-Verträge pro Metrik, Multi-Currency-Regeln für Zeitreihen, Abgrenzung Run-Welt vs. Nicht-Lauf-Zahlungen, Tag/Woche/Monat-Festlegung), **bevor** ein Implementierungs-JSON „Outflow Time-Series Foundation“.

**Foundation-Code (Gap-Closure-Bundle):** [FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md](./FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md), `src/lib/finance/finance-outflow-time-series-foundation.ts` — Metrik-Tiers, MC-Summenregel, `expense` ≠ `executed`, Verdichtungsverbote.

**Sichtbarer Bucket-Loader (Spezialpfad, eine Metrik):** `src/lib/finance/finance-outflow-time-series-loader.ts` — **nur** `cash_out_executed` / `executed_at` (nicht identisch mit Cash-In-Central-Steering). `evaluateOutflowSeriesBucketReadiness` / Achsen-Policy beziehen sich auf dieselbe Semantik.

**Implementierungs-JSON (Foundation-Stufe):** `finance_outflow_time_series_foundation_implementation.json` v1.0.0 — typisierte **Metrik-Tiers** (`series_foundation_ready` = nur `cash_out_executed`; `planned_outflow` = eingeschränkt/Fenster; `expenses_recorded` = nicht für zentrale Serie), **Zeitanker-Matrix** (`OUTFLOW_SERIES_TIME_ANCHOR_SEMANTICS`), **Granularitäts-/Achsen-Policy** (`evaluateOutflowSeriesAxisGranularityPolicy`), **Scope-Claim** (`evaluateOutflowSeriesScopeCompletenessClaim` — keine vollständige Bank-Cash-Out-Behauptung), **Verdichtungsverbote** (`evaluateOutflowSeriesConceptConflation`).

**Sichtbare UI:** [FINANCE_OUTFLOW_TIME_SERIES_UI.md](./FINANCE_OUTFLOW_TIME_SERIES_UI.md) — erste Serie im Trend-&-Vergleich-Hub (`finance_outflow_time_series_ui_implementation.json` v1.0.0).

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (Repo-Beleg) |
|-------|---------------------------|
| Welche Outflow-Quellen existieren? | **`vendor_payment_run_items`** (geplant: pending/submitted + `created_at`; ausgeführt: `executed` + `executed_at`), **`finance.expense_receipts`** (`expense_date`), KPI-Kontext **`vendor_payment_runs`** / Runs in `ap-kpi-definitions.ts` — Auswertungspfad Steering primär über **Items** (`ap-liabilities-steering-service.ts`). |
| Zeitreihenfähig / eingeschränkt / nicht sinnvoll? | **Fenster-Summen:** belastbar. **Trend-Buckets für executed:** `finance-outflow-time-series-loader` (nur `cash_out_executed`). **Geplant/Spesen:** weiterhin Fenster-Summen, keine zentrale Balken-Serie in der generischen Trend-Granularitäts-API. |
| Zeitanker? | `created_at` (geplant), `executed_at` (ausgeführt), `expense_date` (Spesen) — `CASH_FLOW_FOUNDATION.md`, `loadPlannedOutflow` / `loadExecutedOutflow` / `loadExpensesRecorded`. |
| Granularität Tag/Woche/Monat? | **`cash_out_executed`:** `isGranularityAllowedForTrendMetric` erlaubt Tag/Woche/Monat (Alignment mit `evaluateOutflowSeriesAxisGranularityPolicy`). **`planned_outflow` / `expenses_recorded`:** in der generischen Trend-API nicht erlaubt. Cash-In: Woche/Monat in `finance-steering.ts` — **Strukturvergleich**, keine Symmetrie-Behauptung. |
| Lücke Doku vs. echter Zeitreihe? | **Groß** für „Management-Trend“ jenseits der ersten Serie: Doku/KPI-Layer beschreiben Anker und Lücken (z. B. Zahlungen außerhalb von Läufen fehlen im executed-Scope, `AP_OUTFLOW_DEFINITION.md` §5–6). Für **`cash_out_executed`** existiert ein **implementierter** Bucket-Pfad (`finance-outflow-time-series-loader.ts`); geplant/Spesen weiterhin **ohne** zentrale Balken-Serie in dieser Form. |
| Tragende Services/Helper? | `ap-liabilities-steering-service.ts`, `cash-in-vs-cash-out-phase-2-service.ts`, `ap-kpi-definitions.ts`, `cash-flow-foundation.ts`, `ap-outflow-rules.ts`, `finance-trend-comparison-foundation.ts`. |
| Basic vs. Plus (später)? | **Basic:** Zeitanker-Matrix + Guards + ein klar begrenzter Bucket-Prototyp für **eine** Metrik (z. B. nur `executed_outflow`) unter dokumentierten Grenzen. **Plus/später:** Multi-Metrik-Dashboards, Exporte, erweiterte FX-Policy. |
| Priorisierte Vorarbeiten? | Siehe **Abschnitt 11**. |

---

## 3. Repo-basierte Ist-Landkarte

| Artefakt | Rolle | Outflow-Zeitreihe |
|----------|--------|-------------------|
| `src/lib/finance/ap-liabilities-steering-service.ts` | Fenster-Summen planned/executed/expenses | **Nein** (keine Buckets) |
| `src/lib/finance/cash-in-vs-cash-out-phase-2-service.ts` | Komposition mit `getPaymentPeriodTotals` + AP-Steering | **Nein** |
| `src/lib/finance/finance-steering.ts` | Cash-In Buckets | **Vorbild**, nicht für Outflow genutzt |
| `src/lib/finance/finance-trend-comparison-foundation.ts` | Metrik-Klassifikation + Granularitäts-Guard | `cash_out_executed` aligned mit Outflow-Spezialpfad; geplant/Spesen nicht als zentrale Serie |
| `src/lib/finance/finance-outflow-time-series-loader.ts` | Buckets nur `cash_out_executed` (`executed_at`) | **Ja** (Spezialpfad) |
| `src/lib/finance/ap-kpi-definitions.ts` | KPI-Katalog, Zeitanker-Typen | Metadaten, keine Zeitreihen-API |
| `docs/finance/CASH_FLOW_FOUNDATION.md` | Zeitanker-Tabelle | Doku |
| `docs/finance/AP_OUTFLOW_DEFINITION.md` | Lücken Run vs. Nicht-Lauf | Doku |

---

## 4. Outflow-Quelleninventar (ots_01)

| Quelle | Rolle | Klasse | Zeitanker (Steering-Fenster) | Reifegrad | Repo-Beleg |
|--------|-------|--------|------------------------------|-----------|------------|
| `public.vendor_payment_run_items` | Geplanter Bedarf (pending/submitted) | `planned_outflow_candidate` | `created_at` UTC | Fenster-Summe belastbar; Zeitreihe nicht angebunden | `loadPlannedOutflow` |
| `public.vendor_payment_run_items` | Ausgeführter Lauf-Cash-Out | `executed_outflow_candidate` | `executed_at` UTC | wie oben | `loadExecutedOutflow` |
| `finance.expense_receipts` | Erfasste Spesen | `expense_evidence_only` | `expense_date` | wie oben | `loadExpensesRecorded` |
| `public.vendor_payment_runs` | Run-Kopf, aggregierter Status | `scope_boundary_only` / Kontext | nicht primär für Item-Fenster-Summen im Steering-Pfad | KPI-Katalog/Drilldowns | `ap-kpi-definitions.ts`, `ap-drilldown-targets.ts` |
| `public.finance_accounts_payable` | AP-Bestand | nicht Outflow-Bewegung in diesem Audit | `evaluationDate` / Stichtag | Snapshot | `accounts-payable-service.ts` (Abgrenzung) |
| Phase-2-Loader | Vergleich Cash-In vs Bewegungs-KPIs | Komposition | `CentralSteeringQuery` `processFrom`/`processTo` | Vergleich ja, keine Outflow-Trend-API | `cash-in-vs-cash-out-phase-2-service.ts` |

---

## 5. Time-Series-Readiness-Matrix (ots_02)

| Metrik | Zeitanker | Bevorzugte Granularität (Repo-Stand) | Tauglichkeit | Begründung |
|--------|-----------|----------------------------------------|--------------|------------|
| `cash_out_executed` | `executed_at` | Woche/Monat im Trend-Hub (URL `grain`, wie Cash-In); Foundation-Policy zusätzlich Tag — Spezial-Loader `finance-outflow-time-series-loader` | **eingeschränkt** | `trend_limited`; `isGranularityAllowedForTrendMetric` für `cash_out_executed` mit Outflow-Achsen-Policy aligned |
| `planned_outflow` | `created_at` (Item) | wie oben | **eingeschränkt** | Asymmetrie zu `executed_at` (`reasonCode`: `created_at_asymmetric_to_executed_labels_required`) |
| `expenses_recorded` | `expense_date` | wie oben | **eingeschränkt** | `evidence_expense`; nicht Bank-Ausführung (`expense_date_not_bank_execution`) |
| (Vergleich) Cash-In vs Outflow | `paid_at` vs oben | Cash-In: Woche/Monat implementiert | **Vergleich** ohne gemeinsame Outflow-Trendachse | `FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md` §5–6 |

---

## 6. Zeitanker- und Bucketlogik (ots_03)

| Metrik / Strom | Zeitanker | Mögliche Bucketlogik (hypothetisch, nicht implementiert) | Risiko |
|----------------|-----------|------------------------------------------------------------|--------|
| Geplant | `vendor_payment_run_items.created_at` | Gruppierung nach Kalenderwoche/Monat analog `bucketKeyForDate` | „Plan“ ist Erstellzeit der Zeile, nicht Fälligkeit; Trend ohne Label irreführend |
| Ausgeführt | `executed_at` | wie oben | Lücken außerhalb Vendor-Runs (`AP_OUTFLOW_DEFINITION.md` §5) |
| Spesen | `expense_date` | Kalendertag/Woche/Monat | Beleg ≠ Bank; Vermischung mit executed verboten (`cash-flow-foundation.ts`, `isForbiddenTrendAxisPair` für evidence vs execution) |
| Cash-In (Referenz) | `paid_at` | `enumerateSteeringBuckets` + `aggregatePaymentsIntoBuckets` | Nur Strukturvergleich; **keine** automatische Symmetrie zu Outflow |

---

## 7. Scope- und Vollständigkeitsbewertung (ots_04)

| Scope | Inhalt | Bekannte Lücke | Risiko für spätere Zeitreihe |
|-------|--------|----------------|------------------------------|
| Vendor Payment Run Items | Kern der executed/planned Kennzahlen im Steering | Bankzahlungen **ohne** Lauf fehlen | Unterdeckung „echter“ Cash-Out |
| Expense receipts | Separates Schema, `expense_date` | Kein automatischer Bank-Cash-Out | Doppelinterpretation als „Ausgang“ |
| Multi-Currency | Steering summiert Minor über Zeilen; `currencyCode` aus letzter Zeile gesetzt (vereinfacht) | FX-Zeitreihen nicht definiert | Falsche Ein-Währungs-Trends |
| AP-Bestand | Stichtag, nicht Bewegung | Kein Ersatz für Outflow-Trend | KPI-Drift bei Vermischung |

**`expense_recorded` ≠ `executed_outflow`:** explizit in `CASH_FLOW_FOUNDATION.md` §3, `finance-trend-comparison-foundation` `isForbiddenTrendAxisPair(evidence_expense, executed_movement)`.

---

## 8. Kandidaten für spätere Foundation-Helfer (ots_05)

| Baustein | Mögliche Rolle | Readiness | Vorarbeit |
|----------|----------------|-----------|-----------|
| Bucket-Builder (Outflow) | Analog `aggregatePaymentsIntoBuckets` für eine gewählte Metrik + Anker | **Teilweise** — `aggregateExecutedOutflowRowsIntoBuckets` + Loader für `cash_out_executed` | Weitere Metriken nicht als zentrale Serie vorgesehen |
| Time-Axis-Guard | Nutzung `timeAxisForMetricKind`, `isForbiddenTrendAxisPair` | Hoch (vorhanden) | Auf Outflow-Metrik-IDs erweitern |
| Metric-Classification | `classifyTrendReadiness` / `isGranularityAllowedForTrendMetric` | Hoch | Bei neuer Bucket-Implementierung reasonCodes anpassen |
| Scope-Warning-Regeln | Erweiterung `cash-flow-foundation.ts` / Boundaries-Tests | Mittel | — |
| `ap-kpi-definitions` | Zeitanker-Typen (`ApKpiTimeAnchor`) | Metadaten vorhanden | Kein Ersatz für Laufzeit-Buckets |

---

## 9. Operative Drilldown-Ziele (ots_06)

| Metrik/Modul | Zielroute (Beispiele) | Reifegrad | Lücke |
|--------------|------------------------|-----------|-------|
| Vendor runs / Items | `Routes.finance.vendorPaymentRuns`, `vendorPaymentRun(id)` | UI vorhanden | Keine Zeitreihen-Ansicht aus Audit |
| Expense receipts | `Routes.finance.expenseReceipts` | UI vorhanden | — |
| AP Liabilities Steering | `/dashboard/finance/ap-liabilities-steering` | Fenster-KPIs | Kein Trend-Chart |
| Cash-In vs Cash-Out Phase 2 | `Routes.finance.cashInVsCashOutPhase2` | Vergleich | Kein Outflow-Bucket-Trend |

---

## 10. Basic-vs-Plus-Scope (ots_07)

| Stufe | Inhalt (Empfehlung) |
|-------|---------------------|
| **Basic / Muss (später)** | Zeitanker-Matrix in Code/Doku synchron halten; ein Outflow-Bucket-Service für **eine** Metrik unter dokumentierten Grenzen; Guards gegen Vermischung evidence/execution; Tests gegen `finance-trend-comparison-foundation` |
| **Wichtig / sollte** | Multi-Currency-Strategie für Zeitreihen (Tenant-Währung vs. Banner); klare Labels planned vs executed in UI |
| **Später / Plus** | Parallele Trends mehrerer Outflow-Metriken, Export, erweiterte Reporting-Pfade ohne Run |

---

## 11. Priorisierte Vorarbeiten (ots_08)

| Priorität | Vorarbeit | Begründung |
|-----------|-----------|------------|
| **Must-have** | Produktentscheid: welche **eine** Outflow-Metrik zuerst (typisch `executed_outflow`) und akzeptierte Lücken (Nicht-Lauf-Zahlungen) | Sonst keine belastbare „erste Serie“ |
| **Must-have** | Bucket-Spezifikation (UTC, Woche beginnt wie Cash-In oder explizit anders dokumentieren) | Vermeidet doppelte Semantik |
| **Wichtig** | Multi-Currency: Regel pro Bucket (Summierung verboten vs. Tenant-Währung mit Hinweis) | Steering-Code summiert heute Minor ohne FX |
| **Wichtig** | UI/Chart-Fallen-Doku: keine gemeinsame Y-Achse für `planned` und `executed` ohne Kontext | `CASH_FLOW_FOUNDATION.md` |
| **Später/Plus** | Abdeckung Nicht-Lauf-Zahlungen — nur mit neuer Datenquelle/Definition | Außerhalb aktueller Run-Items |

---

## 12. Empfehlung für den nächsten Block

1. **`if_not_ready` (aktueller Stand):** Gap-/Foundation-JSON erstellen mit: Zielmetrik(en), Zeitfeld, Granularität, MC-Regeln, explizite Nicht-Ziele (kein Netto, keine Symmetrie zu Cash-In).  
2. Erst danach: Implementierungs-JSON „Finance Outflow Time-Series Foundation“ (Bucket-Service, Tests, Foundation-Updates).  
3. **Nice-to-have (Audit):** Bei späteren Charts dieselben Warnungen wie im Trend-Hub: keine Pseudo-Globalität; getrennte Achsen/Beschriftung für `created_at` vs `executed_at`.

---

## Referenzen (Repo)

- `src/lib/finance/ap-liabilities-steering-service.ts`
- `src/lib/finance/finance-steering.ts`
- `src/lib/finance/finance-trend-comparison-foundation.ts`
- `src/lib/finance/cash-flow-foundation.ts`
- `src/lib/finance/cash-in-vs-cash-out-phase-2-service.ts`
- `src/lib/finance/ap-kpi-definitions.ts`
- `docs/finance/FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md` (Trend-Matrix)
