# Finance Trend- und Comparison-Panel — Repo-Audit (Bestandsaufnahme)

**Version:** 2026-03-26  
**Modus:** Nur Audit — **keine Implementierung** (vgl. `finance_trend_and_comparison_panel_audit.json`).  
**Projekt:** Easy_ERP  

**Foundation (Gap Closure, Code + Doku):** [`FINANCE_TREND_COMPARISON_FOUNDATION.md`](./FINANCE_TREND_COMPARISON_FOUNDATION.md), Implementierung `src/lib/finance/finance-trend-comparison-foundation.ts` — typisierte Regeln für Trend-Readiness, Vergleichspaare, Zeitachsen/Granularität und Filterkontext.

**Panel-Umsetzung (Implementation-JSON):** [`FINANCE_TREND_COMPARISON_PANEL.md`](./FINANCE_TREND_COMPARISON_PANEL.md), Route `Routes.finance.trendComparison` — modularer Trend-/Vergleichs-Hub **ohne** Forecast/Saved Views/Netto-/Ratio-Logik; kombiniert Cash-In-Trend, Fenster-KPIs aus Phase-2-Loader und Links zu bestehenden Phase-2-Seiten.

---

## 1. Executive Summary

**Ist ein zentrales Finance Trend- und Comparison-Panel derzeit „startklar“?**

**Antwort: Nein — nicht als vollständiges, einheitlich zeitreihenbasiertes Panel.**  
**Readiness: Teilweise.** Im Repo existieren bereits **belastbare Einzelbausteine**: modulare Kennzahlen und Vergleichsflächen (Central Steering, Cash-In vs Cash-Out Phase 2, Receivables vs Liabilities Phase 2) sowie **eine ausgereifte Trendlogik ausschließlich für Zahlungseingänge (Cash-In)** über `finance-steering.ts` (`getPaymentInflowBuckets`, Wochen/Monate) und die **Finance-Übersicht** (`src/app/(main)/dashboard/finance/page.tsx`, u. a. `FinanceSteeringTrendPanel`).  

**Fehlend für ein gemeinsames Trend-/Comparison-Panel:** eine **einheitliche, repo-weite Zeitreihen-Schicht** für AP-Bestand, Aging-Verläufe, geplanten/ausgeführten Vendor-Cash-Out und Spesen — die Metadaten `AP_KPI_AGGREGATION_GRAINS` (`day` / `week` / `month`) in `ap-kpi-service.ts` beschreiben **potenzielle** Körnung, **ohne** dass dafür zentrale Panel-Aggregations-Endpunkte oder gemeinsame UI-Zeitreihen existieren. Stichtags-Snapshots und Bewegungsfenster sind **fachlich bewusst getrennt** (siehe `CENTRAL_STEERING_PHASE_1.md`, `CASH_FLOW_FOUNDATION.md`); eine kombinierte Trendvisualisierung ohne Vermischung erfordert **zusätzliche Vorarbeit**.

**Empfehlung für den nächsten Schritt:** Gemäß JSON **`if_not_ready`**: zuerst ein **gezieltes Foundation-/Gap-Closure-JSON** (Zeitreihenverträge pro Metrik, Fenster- und Zeitanker-Regeln, Wiederverwendbarkeit des Cash-In-Bucket-Musters) — **nicht** unmittelbar ein Implementierungs-JSON für ein großes Panel.

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (Repo-Beleg) |
|-------|---------------------------|
| Welche Metriken sind heute trendfähig? | **Klar trendfähig:** Cash-In (`finance_payments`, `paid_at`) via `getPaymentInflowBuckets` / `aggregatePaymentsIntoBuckets` (`finance-steering.ts`). **Nicht als zentrale Zeitreihe vorhanden:** AR/AP-Bestandssummen, Aging, geplant/ausgeführt/Spesen — aktuell **Snapshot** bzw. **Summe im Fenster** (`finance-central-steering-service.ts`, `ap-liabilities-steering-service.ts`). |
| Welche Vergleiche sind panel-tauglich nebeneinander? | **Bereits als eigene Routen:** RvL Bestand (`receivables-vs-liabilities-phase-2-service.ts`), Cash-In vs Cash-Out Bewegung (`cash-in-vs-cash-out-phase-2-service.ts`) — **ohne** gemeinsame Trendachse. |
| Zeitanker AR/AP/Cash/Spesen? | Tabelle in `CENTRAL_STEERING_PHASE_1.md`, `CASH_FLOW_FOUNDATION.md`, `AP_KPI_DEFINITIONS.md`; Code: `ApKpiTimeAnchor` in `ap-kpi-definitions.ts`. |
| Granularität Tag/Woche/Monat? | **Implementiert für Cash-In-Trends:** `SteeringGranularity` = `week` \| `month` (`finance-steering.ts`). **AP:** `AP_KPI_AGGREGATION_GRAINS` nur als Metadaten (`ap-kpi-service.ts`). |
| Welche Vergleiche belastbar / teilweise / noch nicht? | Siehe **Abschnitt 6** (Comparison-Readiness-Matrix). |
| Routen, Services, Drilldowns? | `Routes.finance.*` in `src/lib/routes.ts`; Loader in genannten `*-service.ts`; Drilldowns in Doku Central Steering / RvL / Cash Phase 2. |
| Basic vs Plus? | Siehe **Abschnitt 11**. |
| Priorisierte Vorarbeiten? | Siehe **Abschnitt 12**. |

---

## 3. Repo-basierte Ist-Landkarte

| Artefakt | Rolle | Trend | Vergleich |
|----------|--------|-------|-------------|
| `src/app/(main)/dashboard/finance/page.tsx` | Finance-Übersicht, Cash-In-Trendpanel | Ja (Buckets) | Teilweise (KPI-Karten + Trend) |
| `src/lib/finance/finance-steering.ts` | `getPaymentInflowBuckets`, `getPaymentPeriodTotals`, `parseFinanceSteeringQuery` | Ja (Cash-In) | Fenster-Summen |
| `src/lib/finance/finance-central-steering-service.ts` | AR-Snapshot, AP via `loadApLiabilitiesSteeringData`, Cash-In-Summe | Snapshot / eine Summe je Fenster | Central-Steering-UI |
| `src/lib/finance/ap-liabilities-steering-service.ts` | AP-Bestand, planned/executed outflow, expenses | Snapshot / Fenster-Summen | AP-Liabilities-Steering |
| `src/lib/finance/cash-in-vs-cash-out-phase-2-service.ts` | Cash-In vs geplant/ausgeführt/Spesen im gleichen Fenster | Keine Zeitreihe im Service | Ja (Vergleichsblock) |
| `src/lib/finance/receivables-vs-liabilities-phase-2-service.ts` | AR/AP Bestand + Aging-Gegenüberstellung | Keine Zeitreihe | Ja (Bestand) |
| `src/lib/finance/open-items-service.ts` | Open Items, Aging pro Stichtag | Stichtagslogik | Drilldown |
| `src/lib/finance/accounts-payable-service.ts` | AP-Aggregate, Aging | Stichtagslogik | Drilldown |
| `src/lib/finance/ap-kpi-definitions.ts` / `ap-kpi-service.ts` | KPI-Katalog, `AP_KPI_AGGREGATION_GRAINS` | Metadaten | Definition Layer |
| `docs/finance/CENTRAL_STEERING_PHASE_1.md` | Modul-Tabelle, Grenzen | — | — |
| `docs/finance/CASH_IN_VS_CASH_OUT_PHASE_2.md` | Asymmetrie, keine Netto-KPI | — | — |
| `docs/finance/RECEIVABLES_VS_LIABILITIES_PHASE_2.md` | Bestandsvergleich, MC-Warnung | — | — |
| `docs/finance/CASH_FLOW_FOUNDATION.md` | Zeitanker planned vs executed | — | — |

---

## 4. Inventar trend- und vergleichsrelevanter Metriken

*Kategorie-Legende:* **stock_snapshot** | **process_movement** | **executed_movement** | **evidence_expense** | **aging_distribution** | **comparison_ready** | **comparison_limited**

| Metrik / Modul | Quelle (Repo) | Kategorie | Zeitanker | Reifegrad | Repo-Beleg |
|----------------|---------------|-----------|-------------|-----------|------------|
| AR Open Items (Summen, Slices) | `listOpenItems` → `computeArSnapshotFromItems` | stock_snapshot, aging_distribution | `evaluationDate` / `asOf` | Snapshot belastbar | `finance-central-steering-service.ts`, `open-items-service.ts` |
| AP offen / Slices / no_due_date | `getAccountsPayableAggregates` | stock_snapshot | `evaluationDate` | Snapshot belastbar | `accounts-payable-service.ts`, `AP_KPI_DEFINITIONS.md` |
| AP Aging | `getAccountsPayableAgingSummary` | aging_distribution | Stichtag | Snapshot belastbar | `accounts-payable-service.ts` |
| Cash-In (Zahlungseingänge) | `finance_payments` | executed_movement | `paid_at` | **Trend:** Woche/Monat | `getPaymentInflowBuckets`, `finance-steering.ts` |
| Cash-In (Central Steering Fenster) | `getPaymentPeriodTotals` | executed_movement | `paid_at` im `procFrom`/`procTo` | Summe im Fenster | `finance-central-steering-service.ts`, `finance-steering.ts` |
| Cash-Out ausgeführt | `vendor_payment_run_items` | executed_movement | `executed_at` | Summe im Fenster (kein Trend-API im Panel-Sinne) | `ap-liabilities-steering-service.ts`, `CASH_FLOW_FOUNDATION.md` |
| Geplanter Outflow | `vendor_payment_run_items` pending/submitted | process_movement | `created_at` | Summe im Fenster | dieselbe Stelle, `CASH_FLOW_FOUNDATION.md` |
| Erfasste Spesen | `finance.expense_receipts` | evidence_expense | `expense_date` | Summe im Fenster | `ap-liabilities-steering-service.ts` |
| RvL Phase 2 (AR vs AP) | komponiert | comparison_ready (Bestand) | `asOf` | Vergleich ja, Trend nein | `receivables-vs-liabilities-phase-2-service.ts` |
| Cash-In vs Cash-Out Phase 2 | komponiert | comparison_ready (Bewegung) | gemeinsames Fenster | Vergleich ja, Trend nein | `cash-in-vs-cash-out-phase-2-service.ts` |
| KPI-Karten (Central Steering) | diverse | gemischt | Snapshot + Fenster | UI modular | `central-steering/page.tsx` |

---

## 5. Trend-Readiness-Matrix

| Metrik / Familie | Zeitanker | Bevorzugte Granularität (Repo-Stand) | Trend-Tauglichkeit | Begründung |
|------------------|-----------|----------------------------------------|--------------------|------------|
| Cash-In (Zahlungseingänge) | `paid_at` | **Woche / Monat** implementiert | **trendfähig** | `getPaymentInflowBuckets`, `enumerateSteeringBuckets` (`finance-steering.ts`), Nutzung auf `finance/page.tsx` |
| AR Bestand (Summen, Slices) | Stichtag `asOf` | Stichtags-Vergleiche (mehrere `asOf` nacheinander **nicht** als Service) | **eingeschränkt** | Keine historische Zeitreihe „Open Balance“ ohne neue Abfragen/Archiv |
| AP Bestand / Slices | Stichtag | wie AR | **eingeschränkt** | Nur Snapshot-Services |
| AP Aging | Stichtag | Bucket-Snapshot | **eingeschränkt** | Trend über Zeit = Folge von Snapshots — fachlich möglich, **technisch nicht vorgebaut** |
| Cash-Out ausgeführt | `executed_at` | Fenster-Summe | **eingeschränkt** | Kein `getVendorOutflowBuckets` analog zu Cash-In im gleichen Umfang |
| Geplanter Outflow | `created_at` (Zeile) | Fenster-Summe | **eingeschränkt** | Asymmetrie zu `executed_at` (`CASH_FLOW_FOUNDATION.md`) — Trend möglich, aber irreführend wenn ohne Label |
| Spesen | `expense_date` | Fenster-Summe | **eingeschränkt** | Kein Trend-Bucket-Service parallel zu Cash-In |
| „Netto“ Cash-In minus Cash-Out | — | — | **derzeit nicht sinnvoll trendfähig** | Explizit ausgeschlossen (`CASH_IN_VS_CASH_OUT_PHASE_2.md`, `CASH_FLOW_FOUNDATION.md`) |

---

## 6. Comparison-Readiness-Matrix

| Vergleichslogik | Quellen | Grenzen | Panel-Tauglichkeit | Vorarbeit |
|-----------------|---------|---------|---------------------|-----------|
| **receivables_vs_liabilities** | Open Items vs `finance_accounts_payable` | Multi-Currency, unterschiedliche „current“-Semantik Aging | **belastbar** für **Bestand nebeneinander** | Route/UI existieren (`RECEIVABLES_VS_LIABILITIES_PHASE_2.md`) |
| **cash_in_vs_cash_out** | `finance_payments` vs `vendor_payment_run_items` | Keine Bank-Vollständigkeit, asymmetrische Anker | **belastbar** als **Juxtaposition** ohne Netto-KPI | `cash-in-vs-cash-out-phase-2-service.ts` |
| **planned_outflow_vs_executed_outflow** | dieselbe Tabelle, unterschiedliche Zeitfelder | Semantik „Plan“ ≠ Ausführung | **teilweise belastbar** | Labels/Trennung sind Pflicht (`CASH_FLOW_FOUNDATION.md`) |
| **expenses_vs_executed_outflow** | Spesen vs Lauf-Ausführung | Spesen ≠ Bank-Cash-Out | **teilweise belastbar** | Nur mit starker UI-Warnung |
| **aging_ar_vs_ap** | `open-items-service` vs `accounts-payable-service` | Gleiche Bucket-Namen, **andere** Inhalte | **teilweise belastbar** | Bereits in RvL Phase 2 footnotet; Panel darf nicht „gleiche Kurve“ suggerieren |

---

## 7. Zeitachsen- und Granularitätsmatrix

| Metrik / Vergleich | Zeitachse | Granularität | Eignung | Risiko |
|--------------------|-----------|--------------|---------|--------|
| AR/AP Snapshot | Kalenderdatum `asOf` | Stichtag | Hoch für **Punkt**-Kennzahlen | Vermischung mit Bewegungsfenster |
| Cash-In Trend | `paid_at` über `from`/`to` | Woche, Monat | Hoch | Kundenfilter ändert Menge (`loadInvoiceIdsForCustomer`) |
| Cash-In (Central) | `procFrom`/`procTo` | Gesamtsumme im Fenster | Mittel | Anders als Finance-Overview-Steering-Query (`central-steering-query` vs `parseFinanceSteeringQuery`) |
| Executed Outflow | `executed_at` | Tag möglich, **nicht** zentral angebunden | Mittel | Nur Läufe |
| Planned Outflow | `created_at` | Tag möglich, **nicht** zentral angebunden | Mittel | Nicht als „Fälligkeit“ lesen |
| Expenses | `expense_date` | Tag möglich, **nicht** zentral angebunden | Mittel | Kein Cash-Substitut |
| Stichtag vs Bewegung | `asOf` vs `procFrom`/`procTo` | — | Trennung **erforderlich** | UI-Fallen bei einer gemeinsamen X-Achse |

---

## 8. Kandidaten für spätere Panel-Module

| Modul | Zweck | Mögliche Quellen | Readiness | Vorarbeit |
|-------|--------|------------------|-----------|-----------|
| KPI-Leiste (Snapshot) | Stichtag + ggf. Fenster | Central Steering Datenpfade | **hoch** | Bereits vorhanden |
| Trendpanel (primär Cash-In) | Zeitreihe | `getPaymentInflowBuckets` | **hoch** | Finance-Übersicht als Muster |
| Zweit-Trend (Cash-Out executed) | Zeitreihe | `vendor_payment_run_items` | **mittel** | Neue Bucket-Funktion analog `finance-steering` |
| Vergleichsmodul (RvL / Cash) | Nebeneinander | Phase-2-Services | **hoch** | Keine Zeitreihe integriert |
| Aging-Dual (AR/AP) | Tabellen/Charts | Open Items + AP Aging | **mittel** | Semantik-Fußnoten |
| Kontextfilter global | URL-Parameter | `central-steering-query` | **mittel** | Domänen-spezifische Filter nicht „global“ vortäuschen |
| Drilldown-Blöcke | Navigation | `Routes.finance.*` | **hoch** | Lücken bei rein trendhypothetischen KPIs ohne Liste |

---

## 9. Filter- und Kontext-Readiness

| Filter | Betroffene Module | Global nutzbar? | Risiko |
|--------|-------------------|-----------------|--------|
| `asOf` | AR-Snapshot, AP-Snapshot, RvL | Ja für **Bestand** | Bewegungsmodule nutzen anderes Fenster |
| `procFrom` / `procTo` | Cash-In, Runs, Spesen, Central-Bewegung | Ja für **Bewegung** | Falsche Erwartung für AR/AP-Bestand |
| `customer` | AR, Cash-In | **Nur** diese Domänen | Auf AP nicht anwendbar |
| `vendorId` / `legalEntityId` / `apStatus` | AP, Teile von Runs/Spesen | **Nur** wo Join/Filter unterstützt | „Globaler“ Filter täuscht |
| Legal Entity (AP) | AP-Listen | Modulspezifisch | — |

---

## 10. Operative Drilldown-Ziele

| Modul / KPI | Zielroute (Beispiel) | Reifegrad | Lücke (Panel ohne Liste?) |
|-------------|----------------------|-----------|----------------------------|
| Open Items | `Routes.finance.openItems` | hoch | nein |
| Accounts Payable | `Routes.finance.accountsPayable` + KPI-Query | hoch | nein |
| Zahlungseingänge | `Routes.finance.payments` + Datum | hoch | nein |
| Vendor Payment Runs | `Routes.finance.vendorPaymentRuns` | hoch | nein |
| Vendor Payment Reporting | `Routes.finance.vendorPaymentReporting` | hoch | nein |
| Expense Receipts | `Routes.finance.expenseReceipts` | hoch | nein |
| Central Steering | `Routes.finance.centralSteering` | hoch | nein |
| RvL Phase 2 | `Routes.finance.receivablesVsLiabilitiesPhase2` | hoch | nein |
| Cash-In vs Cash-Out Phase 2 | `Routes.finance.cashInVsCashOutPhase2` | hoch | nein |
| Hypothetisches „Trend nur KPI ohne Liste“ | — | niedrig | **ja** — vermeiden |

---

## 11. Basic-vs-Plus-Scope (Empfehlung)

### Basic / Muss (späteres Panel minimal)

- **Bestandsvergleiche** und **Bewegungsvergleiche** als **getrennte** Bereiche oder Tabs (keine gemeinsame Netto-Zeitreihe).
- **Cash-In-Trend** aus bestehendem Muster (`finance-steering.ts`) — keine neuen FX-Regeln.
- **Klare Beschriftung** von Zeitankern (übernahme aus `CASH_FLOW_FOUNDATION.md`).
- **Drilldowns** nur auf bestehende Routen.

### Später optional

- Zweite Zeitreihe (z. B. executed outflow) **nach** dediziertem Loader mit denselben Qualitätsregeln wie Cash-In.
- Stichtags-Serien (AR/AP über Zeit) als **separate** Sparklines mit Datenqualitäts-Hinweis.

### Plus (nicht Basic)

- Konfigurierbare Metrik-Mixe, **Saved Views**, **Forecast/Szenarien**, **Budget-vs-Ist**, Exporte — nicht im aktuellen Audit-Scope; würden neue Datenhaltung/Prozesse voraussetzen.

---

## 12. Priorisierte Vorarbeiten

| Priorität | Vorarbeit | Kurzbegründung |
|-----------|-----------|----------------|
| **Must-have** | Einheitliche **Trennung** Snapshot-Zeitachse vs. Bewegungsfenster in jeder Panel-Zeile | Vermeidet die in `CASH_FLOW_FOUNDATION.md` beschriebenen UI-Fallen |
| **Must-have** | **Kein** gemeinsames „Netto-Trend“-KPI ohne Produktentscheidung | Bereits fachlich ausgeschlossen |
| **Wichtig** | Optional: **Outflow-Buckets** analog `getPaymentInflowBuckets` für `executed_at` / gesondert für `created_at` | Sonst nur Cash-In echt trendfähig |
| **Wichtig** | Multi-Currency-Regeln (`receivables-vs-liabilities-foundation.ts`) für jedes neue kombinierte Widget | Sonst falsche Addition |
| **Später / Plus** | Historische AR/AP-Bestände als Zeitreihe (Persistenz oder teure Recompute) | Derzeit nur Stichtags-Services |

---

## 13. Empfehlung für den nächsten Block

1. **Foundation-/Gap-Closure-JSON** erstellen, das mindestens festlegt:  
   - welche Metriken eine **Zeitreihe** erhalten dürfen,  
   - welche **Zeitanker** pro Serie gelten,  
   - welche **Granularität** (Tag/Woche/Monat) pro Domäne,  
   - und dass **Vergleichs-** und **Trend-**UI **getrennt** bleiben oder klar segmentiert sind.  

2. Erst **danach** ein **Implementierungs-JSON** „Finance Trend and Comparison Panel“ — mit engem Scope (z. B. Erweiterung der Finance-Übersicht um **eine** zweite Serie unter gleichen Warnregeln).

---

### Nice-to-have (Audit)

- **Modulreihenfolge im späteren Panel:** zuerst **Stichtags-KPIs** (oder klar als „Stand“), dann **Bewegungsfenster**, dann **Vergleichsblöcke** (RvL, Cash Phase 2) als Verlinkung oder eingebettete Zusammenfassung — entspricht der mentalen Trennung in `CENTRAL_STEERING_PHASE_1.md`.  

- **UI-Falle:** Snapshot (AR offen am Tag X) und Bewegung (Cash-In in Woche Y) **nicht** auf **einer** Y-Achse ohne Kontext — sonst falsche Managementinterpretation.

---

## Referenzen (Pflicht aus JSON)

- `docs/finance/FINANCE_TREND_COMPARISON_FOUNDATION.md` (Foundation-Layer zum Audit; Tests: `src/lib/finance/__tests__/finance-trend-comparison-foundation.test.ts`)
- `docs/finance/CENTRAL_STEERING_PHASE_1.md`
- `docs/finance/CASH_IN_VS_CASH_OUT_PHASE_2.md`
- `docs/finance/RECEIVABLES_VS_LIABILITIES_PHASE_2.md`
- `docs/finance/CASH_FLOW_FOUNDATION.md`
- `docs/finance/AP_KPI_DEFINITIONS.md`
- `docs/finance/OPEN_ITEMS_DEFINITION.md`
- `docs/finance/AP_OPEN_ITEMS_DEFINITION.md`
