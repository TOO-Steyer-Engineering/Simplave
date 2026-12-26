# Finance Trend & Outflow — Phase Next (Repo-Audit)

**Version:** 2026-03-26  
**JSON:** `finance_trend_outflow_phase_next_audit.json` v1.0.0  
**Modus:** Nur Audit — **keine Implementierung** (keine Migrationen, kein Umbau bestehender Dateien).

**Quellen (Pflicht):** siehe `context.source_documents_to_respect` im JSON; ergänzend nur Repo-Belege unten.

---

## 1. Executive Summary

**Tragfähige nächste Ausbaustufe:** Eine **weitere foundation-konforme Vertiefung** von Trend & Vergleich / Outflow ist **seriös**, wenn sie **streng getrennte** Darstellungen (eigene Charts oder klar beschriftete Blöcke), **keine** Vermischung von Zeitankern (`executed_at` vs. `created_at` vs. `expense_date`) und **fortgesetzte** Sichtbarmachung der **Scope-Lücke** `OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS` einhält.

**Stärken des Ist-Stands:** Es gibt bereits **eine implementierte** Outflow-Bucket-Serie für **`cash_out_executed`** (`loadExecutedOutflowTimeSeriesForTrend`, `FinanceOutflowExecutedSeriesSection`), gebündelte Regeln in `finance-outflow-time-series-foundation.ts`, Multi-Currency-Guards und explizite **Verbots**-Helfer für Konzeptverdichtung (`evaluateOutflowSeriesConceptConflation`).

**Stand (Alignment):** `isGranularityAllowedForTrendMetric("cash_out_executed", …)` ist mit `evaluateOutflowSeriesAxisGranularityPolicy` / Outflow-Loader ausgerichtet (`allowed: true` für Tag/Woche/Monat); `planned_outflow` / `expenses_recorded` bleiben in der generischen API ohne zentrale Serie. UI: separater Block `FinanceTrendPlannedOutflowSection` (kein gemeinsames Chart mit executed).

**Empfehlung nächster Implementierungs-/Foundation-JSON-Block:** Entweder **(A)** ein **Boundary-/Loader-Konsistenz-JSON** (`isGranularityAllowed…` vs. Outflow-Implementierung, ggf. nur Kommentar + Tests + einheitliche reasonCodes), **oder** **(B)** ein **strikt begrenztes** zweites UI-Modul: z. B. **separater** „Fenster-/Referenz“-Block für `planned_outflow` **ohne** Zentralserie (nur Summen/Strip wie Phase-2-Kontext) — **nicht** im selben Chart wie `cash_out_executed`. Eine **zweite zentrale Balken-Serie** für `planned_outflow` ist in der Foundation mit `foundationBucketAllowed: false` **nicht** als nächster gleichwertiger Schritt vorgesehen.

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (Repo-Beleg) |
|-------|---------------------------|
| Welche Teile sind stark genug für die nächste Stufe? | **Cash-In-Trend** (`getPaymentInflowBuckets`, `FinanceSteeringTrendPanel`), **Phase-2-Snapshot** (`loadCashInVsCashOutPhase2Data`), **Outflow executed-Serie** (Loader + UI) — jeweils mit dokumentierten Grenzen. |
| Welche zusätzlichen Bewegungsfenster-Blöcke sind seriös? | **Getrennte** Blöcke für geplant vs. ausgeführt vs. Spesen **nur** mit eigenem Anker-Label; keine gemeinsame „Outflow“-Achse ohne Beschriftung (`evaluateOutflowSeriesConceptConflation`, `CASH_FLOW_FOUNDATION.md` über `isForbiddenTrendAxisPair`). |
| Welche Serien/Vergleichsformen zulässig? | Siehe **Abschnitt 5**; zentral nur `cash_out_executed` als erste Serien-Kandidatin; `planned_outflow`/`expenses_recorded` **eingeschränkt** oder **nicht** als zentrale Serie. |
| Wie stark begrenzt die Scope-Lücke Nicht-Run-Zahlungen? | **Stark:** Jede „vollständige Bank-Cash-Out“-Lesart ist foundationseitig ungültig (`evaluateOutflowSeriesScopeCompletenessClaim("implies_all_bank_cash_out")`); UI muss Run-Welt kommunizieren. |
| Was nicht in dasselbe Chart / denselben unbeschrifteten Block? | `planned_outflow` + `cash_out_executed`, `expenses_recorded` + `cash_out_executed`, `expenses` + `planned` ohne Trennung — siehe `evaluateOutflowSeriesConceptConflation`. |
| Loader-/Boundary-Vorarbeiten? | Siehe **Abschnitt 7**; v. a. Trend-Foundation vs. Outflow-Loader, MC-Banner-Konsistenz, Drilldown-Parameter. |
| Basic vs. Plus? | Siehe **Abschnitt 9**. |

---

## 3. Inventar des bestehenden Trend-/Outflow-Standes

| Artefakt | Rolle | Reifegrad | Ausbaurelevanz |
|----------|--------|-----------|----------------|
| `trend-comparison/page.tsx` | Trend-Hub: Header, Filter, Cash-In-Panel, Outflow-Section, Phase-2-Links | **Hoch** (End-to-end) | Erweiterung um **weitere** Sektionen nur mit klarem Layout |
| `finance-trend-comparison-loader.ts` | Lädt Cash-In-Buckets, Phase-2, `executedOutflowSeries` | **Hoch** | Parallel-Loader für weitere Metriken nur bei getrennten Typen |
| `finance-outflow-time-series-loader.ts` | `cash_out_executed`, `vendor_payment_run_items`, `executed_at` | **Hoch** für **eine** Metrik | Vorlage für **keine** 1:1-Kopie für planned/expenses ohne neue Policy |
| `finance-outflow-time-series-foundation.ts` | Tiers, Anker, MC, Scope-Gap-Konstante, Conflation-Verbote | **Hoch** | Zentrale Stelle für **Allowlist**-Logik |
| `finance-trend-comparison-foundation.ts` | `classifyTrendReadiness`, `isGranularityAllowedForTrendMetric`, Vergleichspaare | **Hoch**, aber s. o. **Inkonsistenz** zu Outflow-Buckets | **Muss** vor „großem“ Block aligniert werden |
| `FinanceOutflowExecutedSeriesSection.tsx` | Balkendiagramm + KPI-Kontext + Boundary-Texte | **Hoch** | Wiederverwendbare Shell; **kein** Mischen weiterer Metriken in dasselbe Chart |
| `FinanceSteeringTrendPanel.tsx` | Cash-In | **Hoch** | Referenz für Achsen/Bucket-Labels |
| `cash-in-vs-cash-out-phase-2-service.ts` | Fenster-KPIs asymmetrisch | **Hoch** (Vergleich, keine Trend-API) | Bleibt **parallel** zur Trend-Seite, nicht Ersatz für Outflow-Serie |
| Doku `FINANCE_OUTFLOW_TIME_SERIES_UI.md` | Grenzen, Drilldowns | **Hoch** | Pflicht-Referenz für nächste UI-JSON |
| Doku `FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md` | Historische Lücken Bucket-Schicht | **Mittel** (teilweise durch UI geschlossen) | Abschnitt „kein zentraler Bucket“ teilweise **überholt** — Doku-Update empfohlen |

---

## 4. Mögliche nächste Outflow-/Bewegungsfenster-Module

| Modul-Idee | Quelle / Zeitanker | Grenzen | Readiness |
|------------|---------------------|---------|-----------|
| **A. Outflow executed — Vertiefung** | `executed_at`, weiter nur Run-Items | Scope-Lücke, MC dominant | **Hoch** — bestehende Basis |
| **B. Geplanter Outflow — Fenster-/Strip (kein zweites Zentral-Chart)** | `vendor_payment_run_items.created_at` | `planned_outflow`: Tier `restricted_window_only`; `evaluateOutflowSeriesAxisGranularityPolicy` → **kein** `foundationBucketAllowed` für Zentralserie | **Mittel** — nur als **eigenständiger** Block mit `created_at`-Labels |
| **C. Spesen — eigener Kontext-Block** | `expense_date` | `expenses_recorded`: `not_recommended_for_central_series`; **niemals** mit executed vermischen | **Niedrig–Mittel** — eher **Link + Summe** oder separates Mini-Chart mit Beleg-Hinweis |
| **D. Phase-2-Vergleich vertieft** | gemischte Anker über Phase-2-Seite | Bereits **allowed** `cash_in_vs_cash_out` mit Boundary | **Hoch** für **Navigation/Copy**, nicht für ein kombiniertes Trend-Chart |
| **E. „Nicht-Run“-Zahlungen abbilden** | würde andere Tabellen/Anker brauchen | **Risiko:** erweitert Scope ohne neue Datenverträge — **nicht** ohne separates Daten-/Boundary-Audit | **Niedrig** als nächster Schritt |

---

## 5. Allowlist / Blocklist — weitere Serien und Vergleichsformen

| Kandidat | Status | Begründung (Repo) |
|----------|--------|-------------------|
| Zweite **Balken-Serie** nur `cash_out_executed` (z. B. andere Filter) | **Eingeschränkt zulässig** | Gleiche Metrik, gleicher Anker — ok wenn nicht als „zweite Wahrheit“ |
| **Zentrale** Balken-Serie `planned_outflow` (created_at) | **Unzulässig** als „gleiche“ Zentralserie | `foundationBucketAllowed: false` in `evaluateOutflowSeriesAxisGranularityPolicy` |
| **Zentrale** Serie `expenses_recorded` | **Unzulässig** | Tier `not_recommended_for_central_series` |
| **Overlay** executed + planned **in einem** Chart | **Unzulässig** | `evaluateOutflowSeriesConceptConflation(planned, executed)` → forbidden |
| **Overlay** expenses + executed | **Unzulässig** | `expense_recorded` + `cash_out_executed` forbidden |
| Side-by-Side **zwei** Charts (executed vs. planned) mit **zwei** Y-Achsen-Beschriftungen | **Eingeschränkt zulässig** | Nur mit klarem Titel/Anker pro Chart — kein gemeinsamer „Outflow“-Titel ohne Unterscheidung |
| Cash-In + Outflow **in einem** kombinierten Chart | **Unzulässig** | Verschiedene Zeitachsen-Typen / Metrikarten — vgl. `snapshotVersusMovementAxisConflict`, Panel-Audit |
| Vergleich **nur** als Text/KPI-Strip (Phase-2-Daten) neben Trend | **Zulässig** | Entspricht bestehendem Phase-2-Snapshot auf der Seite |

---

## 6. Scope-Lücke außerhalb der Vendor-Run-Welt

| Scope-Thema | Modulidee | Risiko | Erforderliche Boundary |
|-------------|-----------|--------|------------------------|
| Zahlungen ohne Vendor Payment Run | „vollständiger“ Cash-Out-Trend | **Hoch** (Unterdeckung / falsche Sicherheit) | Keine Serie ohne neue Datenquelle + Vertrag; aktuell `OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS` |
| Run-only executed-Serie als „fast alles“ verkaufen | Marketing/Überschrift | **Hoch** | UI: Run-Welt + Link zu Runs/Reporting; Foundation: `implies_all_bank_cash_out` verbieten |
| Multi-Currency im Fenster | Balken nur dominant ISO | **Mittel** | `evaluateOutflowSeriesMultiCurrencySum` — Banner/Partition |
| FX in der Serie | Stille Umrechnung | **Hoch** | Weiterhin **verboten** ohne explizite Produktregel (Foundation: keine stille FX-Serie dokumentiert) |

**Fazit:** Die Lücke **begrenzt** jeden nächsten Schritt, der **Bank-vollständigen** Outflow suggeriert. Seriös bleiben: **Run-Welt vertiefen**, **Labels**, **Drilldowns**, **getrennte** geplante/spesenbezogene **Informations**blöcke — **nicht** „die Lücke schließen“ durch eine Zeile im gleichen Chart ohne neue Datenpipelines.

---

## 7. Loader-, Boundary- und Foundation-Gaps

| Priorität | Vorarbeit | Kurzbegründung |
|-----------|-----------|----------------|
| **P0** | `isGranularityAllowedForTrendMetric` vs. real implementierte Outflow-Buckets **angleichen oder** dokumentieren („Outflow nutzt `evaluateOutflowSeriesAxisGranularityPolicy`“) | Vermeidet falsche Consumer-Annahmen |
| **P0** | `FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md` Abschnitte zu „kein Bucket im Repo“ **gegenlesen** vs. aktueller Loader | Audit-Text sonst irreführend |
| **P1** | Einheitliche **reasonCodes** in UI/Tests für MC + Scope-Gap | Konsistente Boundary-Copy |
| **P1** | Drilldown-URLs (Vendor Runs, Reporting, Expense Receipts) **Query-Kohärenz** mit `steering` prüfen | Bereits verlinkt in `page.tsx` — bei neuen Blöcken gleiches Muster |
| **P2** | Optional: Tag-Granularität für Outflow nur wenn `FinanceSteeringQuery`/`enumerateSteeringBuckets` Tag unterstützt und Product will | Loader-Kommentar sagt „Woche oder Monat“ — mit Policy `day` erlaubt; **URL/Trend-Filter** prüfen |
| **P2** | Chart-Fallen-Doku (siehe Abschnitt 11 nice-to-have) | Onboarding für nächste UI-JSON |

---

## 8. Drilldown- und Query-Readiness

| Modul/Kandidatenblock | Zielroute | Query-Weitergabe | Readiness |
|------------------------|-----------|------------------|-----------|
| Cash-In Trend | `payments` (mit Datum) | `financeSteeringQueryToPaymentsListHref` | **Hoch** |
| Phase-2 Cash / RvL | `cashInVsCashOutPhase2`, `receivablesVsLiabilitiesPhase2` | `serializeCentralSteeringQuery(central)` | **Hoch** |
| Outflow executed | Vendor Runs, Reporting, Expense Receipts | statische Routen + Kontext in Labels | **Mittel–Hoch** (kein parametrisierter Deep-Link für jedes Item ohne Erweiterung) |
| Central Steering | `central-steering` | über `central` aus Steering | **Hoch** |

---

## 9. Basic vs. Plus

| Scope | Inhalt | Begründung |
|-------|--------|------------|
| **Basic (nächster realistischer Block)** | Foundation-Konsistenz (`isGranularityAllowed…` / Doku), ggf. **Copy-/Boundary**-Polish auf Trend-Seite; **kein** zweites Zentral-Chart für planned/expenses | Maximale Klarheit, minimales Risiko |
| **Basic+** | Eigenständiger **zweiter** UI-Block „Geplant (created_at)“ als **Tabelle oder kleines Balkendiagramm** mit explizitem Hinweis „nicht Ausführung“ — **nach** Foundation-Review | Nur wenn Platz und Copy-Regeln stehen |
| **Plus (später)** | Zusätzliche Datenquellen für Nicht-Run-Outflow, gespeicherte Ansichten, Export — **nur** mit eigenem Daten-/Security-Audit | Hoher Aufwand, nicht „nächster kleiner JSON“ |

---

## 10. Empfehlung für den nächsten Implementierungsblock

1. **Wenn Readiness „API drift“ als Blocker gilt:**  
   **JSON-Typ:** Vorbereitung / Konsistenz — z. B. `finance_trend_outflow_foundation_alignment.json` (Namen frei) — Inhalt: Trend-Foundation-`reasonCode`/Hilfstexte, Test-Updates, Doku-Sync `FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md` vs. Ist-Loader.

2. **Wenn Produkt **sofort** sichtbaren Mehrwert will und API als technische Schuld akzeptiert:**  
   **JSON-Typ:** Implementierung **eines** zusätzlichen, **getrennten** UI-Moduls „Geplanter Outflow (Fenster)“ **ohne** Zentral-Bucket-Freigabe in `evaluateOutflowSeriesAxisGranularityPolicy` — nur Fensteraggregation + Boundary (Anker `created_at`), **neben** der executed-Serie, nicht im selben Chart.

**Nicht empfohlen als erster Schritt:** Eine „Forecast“- oder „Netto-Cash“-Trendlinie oder die Scope-Lücke durch **Annahmen** schließen — widerspricht JSON-`hard_rules` und bestehenden Foundations.

---

## 11. Nice-to-have (JSON)

- **Modulreihenfolge** auf der Trend-Seite für den nächsten Block: zuerst **Cash-In** (etabliert) → **Outflow executed** (etabliert) → **neuer** Block **unterhalb** mit eigener Überschrift („Geplant“, „Spesen“) — nie zwischen Cash-In und Outflow **ohne** Trennlinie/Beschreibung mischen.
- **UI-/Chart-Fallen:** (1) Gemeinsame Legende für zwei Zeitanker-Typen. (2) „Outflow“ als Sammelbegriff ohne Run-Hinweis. (3) Automatische Symmetrie-Erwartung zu Cash-In bei unterschiedlicher Vollständigkeit.

---

## Quellen (Repo-Dateien)

- `src/app/(main)/dashboard/finance/trend-comparison/page.tsx`
- `src/lib/finance/finance-trend-comparison-loader.ts`
- `src/lib/finance/finance-outflow-time-series-loader.ts`
- `src/lib/finance/finance-outflow-time-series-foundation.ts`
- `src/lib/finance/finance-trend-comparison-foundation.ts`
- `src/components/finance/FinanceOutflowExecutedSeriesSection.tsx`
- `docs/finance/FINANCE_TREND_COMPARISON_PANEL.md`, `FINANCE_TREND_COMPARISON_FOUNDATION.md`
- `docs/finance/FINANCE_OUTFLOW_TIME_SERIES_UI.md`, `FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md`
- `docs/finance/FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md`, `docs/finance/CASH_FLOW_FOUNDATION.md`, `docs/finance/CASH_IN_VS_CASH_OUT_PHASE_2.md`
- `docs/finance/FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`
