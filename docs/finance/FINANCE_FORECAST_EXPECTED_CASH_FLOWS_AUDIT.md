# Finance Forecast / Expected Cash Flows — Repo-Audit (Vorbereitung)

**Version:** 2026-03-26  
**Modus:** Nur Audit — **keine Implementierung** (vgl. `finance_forecast_expected_cash_flows_audit.json`).  
**Projekt:** Easy_ERP  

**Quellen (Doku):** [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md), [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md), [RECEIVABLES_VS_LIABILITIES_PHASE_2.md](./RECEIVABLES_VS_LIABILITIES_PHASE_2.md), [CENTRAL_STEERING_PHASE_1.md](./CENTRAL_STEERING_PHASE_1.md), [AP_KPI_DEFINITIONS.md](./AP_KPI_DEFINITIONS.md), [OPEN_ITEMS_DEFINITION.md](./OPEN_ITEMS_DEFINITION.md), [AP_OPEN_ITEMS_DEFINITION.md](./AP_OPEN_ITEMS_DEFINITION.md).

---

## 1. Executive Summary

**Sind Forecast / Expected Cash Flows derzeit „startklar“ als Feature-Block?**

**Antwort: Nein — nicht als integrierte Forecast-/Erwartungs-UI oder zentrale Prognose-Engine.**  
**Readiness: Teilweise auf der Ebene von Rohdaten und Beobachtungs-KPIs** (offene Posten, Fälligkeiten, geplanter Outflow in Läufen), die **später** als Input für **einfache Expected-Sichten** dienen könnten — nicht aber als belastbare **Forecast**-Logik.

Im Repo sind **Forecast, Saved Views, Trendprojektion** für die bestehenden Finance-Vergleichs-/Steuerungsflächen **explizit ausgeschlossen** (z. B. `CASH_IN_VS_CASH_OUT_PHASE_2.md` Abschnitt 4, `CENTRAL_STEERING_PHASE_1.md`, `RECEIVABLES_VS_LIABILITIES_PHASE_2.md`, `FINANCE_TREND_COMPARISON_FOUNDATION.md`). Es gibt **kein** kanonisches „Expected Cash Flow“-Modul und **keine** Budget-vs-Ist- oder Szenario-Schicht im Finance-Kern.

**Empfehlung für den nächsten Block:** Gemäß JSON **`if_not_ready`**: zuerst ein **gezieltes Gap-/Foundation-JSON** (Definition „Expected“ vs „Forecast“, Datenverträge, Unsicherheits-/MC-Regeln, Abgrenzung zu Projekten/Plus), **bevor** ein Implementierungs-JSON „Finance Forecast / Expected Cash Flows“.

**Foundation-Code (Gap-Closure-Bundle):** [FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md](./FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md), `src/lib/finance/finance-expected-forecast-foundation.ts` — Nuancen, Metrik-Kontrakte, Forecast außerhalb Produkt-Scope; **kein** Forecast-UI.

**Implementierungs-JSON (Foundation-Stufe, kein End-UI):** `finance_forecast_expected_cash_flows_foundation_implementation.json` v1.0.0 — **Metrik-Tiers** pro Kontrakt, **Zeitachsen-Mapping** (`expectationTimeAxisForContract`, Achsen-Kollisionen via `expectationTimeAxisPairMismatches`), **Terminology-Guards** (keine garantierten Cash-Termine aus Due/Open, keine Forecast-Engine-Behauptung), **MC-Summen** (`evaluateExpectationMixedCurrencySum`), **Scope-Claims** (`evaluateExpectedFoundationScopeClaim`), **Observed ≠ Forecast-Headline** (`evaluateObservedContractMustNotBeForecastLabeled`).

---

## 2. Antworten auf die Kernfragen

| Frage | Kurzantwort (Repo-Beleg) |
|-------|---------------------------|
| Welche Quellen könnten Basis für Expected Cash Flows sein? | **AR:** offene Forderungen mit `due_date`, Slices (`open-items-service.ts`, `OPEN_ITEMS_DEFINITION.md`). **AP:** offene Verbindlichkeiten, Fälligkeits-Slices (`accounts-payable-service.ts`, `AP_OPEN_ITEMS_DEFINITION.md`). **Outflow-Prozess:** `planned_outflow` über `vendor_payment_run_items` + `created_at` (`ap-liabilities-steering-service.ts`, `CASH_FLOW_FOUNDATION.md`). **Referenz (Ist):** `finance_payments.paid_at`, ausgeführter Outflow `executed_at` — keine Prognose. |
| Expected vs. Forecast? | **Due-/open-/planned** liefern **Näherungen** („was ist offen / was liegt im Lauf“), **keine** automatische Eintrittswahrscheinlichkeit oder Szenario — ohne neue fachliche Schicht keine echte Forecast-Logik. |
| Plausible Metriken für erwartete Sichten? | **Eingeschränkt:** z. B. Summen offener Posten nach Fälligkeitsfenster; **geplanter** Outflow im Fenster — jeweils mit klarer Kennzeichnung als **Bestands-/Prozessdaten**, nicht als garantierte Cash-Termine. |
| Zeitachsen / Granularität? | Stichtag (`asOf`), Kalender-Fenster (`processFrom`/`processTo`), Fälligkeitsdatum — **kein** einheitliches Forecast-Granularitätsmodell im Repo. |
| Grenzen / Unsicherheit? | **Multi-Currency** (z. B. RvL-Banner), **no_due_date**, asymmetrische Cash-In/Cash-Out-Abdeckung, Spesen ≠ Bank — in Phase-2-/Foundation-Doks genannt. |
| Drilldown-Ziele? | `Routes.finance.openItems`, `accountsPayable`, `payments`, `vendorPaymentRuns`, Phase-2-Routen — siehe Abschnitt 9. |
| Basic vs. Plus? | **Basic (später):** eine klar abgegrenzte „Expected“-Read-only-Sicht auf **eine** Dimension (z. B. due-basierte AR-Summen). **Plus:** Szenarien, Konsolidierung, Projekt-Cash-Forecast — nicht vorbereitet. |
| Vorarbeiten? | Siehe Abschnitt 11. |

---

## 3. Repo-basierte Ist-Landkarte

| Bereich | Artefakt | Rolle für „Expected“ |
|---------|----------|-------------------------|
| Forderungen / offen | `open-items-service.ts`, `finance_invoices` | Fälligkeit, Beträge, Slices |
| Verbindlichkeiten | `accounts-payable-service.ts`, `finance_accounts_payable` | `due_date`, Slices, Aging |
| Bewegung / Referenz | `finance-steering.ts`, `ap-liabilities-steering-service.ts` | Ist-/Fenster-KPIs, kein Forecast |
| Vergleich | `cash-in-vs-cash-out-phase-2`, `receivables-vs-liabilities-phase-2` | Explizit **ohne** Forecast |
| Zentral | `central-steering`, `finance-central-steering-service.ts` | Modular, kein Forecast |
| Trend-Hub | `trend-comparison` | Kein Forecast (`FINANCE_TREND_COMPARISON_PANEL.md`) |
| Projekte | `commercials/budget-forecast/page.tsx` | **Platzhalter** „coming soon“ (`common.comingSoon`), **kein** Finance-Treiber |

---

## 4. Quelleninventar für erwartete Cash Flows (fef_01)

| Quelle | Rolle | Klasse | Unsicherheit | Repo-Beleg |
|--------|-------|--------|---------------|------------|
| `finance_invoices` (offen) | Offene Forderungen, `due_date` | `due_based_candidate` | Zahlungseingang ≠ Fälligkeit; Teilzahlungen | `open-items-service.ts`, `OPEN_ITEMS_DEFINITION.md` |
| `finance_accounts_payable` (offen) | Offene AP, Fälligkeit | `due_based_candidate` | Zahlung ≠ Fälligkeit; MC | `accounts-payable-service.ts` |
| `vendor_payment_run_items` (pending/submitted) | Geplanter Auszahlungsbedarf | `process_based_candidate` | `created_at` ≠ fälliger Zahlungstermin (`CASH_FLOW_FOUNDATION.md`) |
| `vendor_payment_run_items` (executed) | Referenz Ist-Ausgang | `observed_only` | Keine Erwartung |
| `finance_payments` | Referenz Ist-Eingang | `observed_only` | — |
| `finance.expense_receipts` | Beleg-Datum | `observed_only` / Abgrenzung | Kein Cash-Forecast |
| Projekte Budget-Forecast UI | Platzhalter | `not_forecast_ready` (für konzernweiten Cash) | Keine Datenanbindung im Screen | `budget-forecast/page.tsx` |

---

## 5. Grenze zwischen Expected und Forecast (fef_02)

| Logik | Datenbasis | Einstufung | Risiko bei Überdehnung |
|-------|------------|------------|-------------------------|
| Summe offener AR nach Fälligkeitsintervall | `due_date`, offener Betrag | **Expected-Näherung** (due-based) | Als „sichere Zahlung“ am Datum missverstanden |
| Summe offener AP nach Slice | `due_date`, `remaining_minor` | **Expected-Näherung** | Gleiches Risiko; MC |
| Geplanter Outflow (Lauf) | pending/submitted, `created_at`-Fenster | **Prozess-Erwartung**, nicht Kalender-Fälligkeit | Als „fälliger Cash-Out“ interpretiert |
| Szenario „+10 % Umsatz“ | — | **Forecast** (nicht im Repo) | Scheingenauigkeit |
| Budget-vs-Ist | — | **Abgrenzung** (nicht in diesem Audit) | `CENTRAL_STEERING_AR_VS_AP_PHASE_1_AUDIT.md` nennt fehlendes kanonisches Modell |

---

## 6. Readiness späterer Metriken (fef_03)

| Metrik (konzeptionell) | Quelle | Zeitlogik | Readiness | Begründung |
|------------------------|--------|------------|-----------|------------|
| expected_cash_in_due_based (Konzept) | Offene Rechnungen, `due_date` | Kalender / Buckets | **eingeschränkt** | Kein zentraler Service „Forecast“; Daten in Open Items vorhanden |
| expected_cash_out_due_based (Konzept) | AP offen, `due_date` | wie oben | **eingeschränkt** | wie oben |
| expected_planned_outflow | Run-Items pending/submitted | `created_at`-Fenster | **eingeschränkt** | Semantik ≠ Fälligkeit (`AP_OUTFLOW_DEFINITION.md`) |
| observed_vs_expected_reference | Ist vs. due-Summen | Vergleich manuell denkbar | **eingeschränkt** | Keine implementierte „expected“-Spalte |
| Rollierender 12-Monats-Forecast | — | — | **derzeit nicht sinnvoll** | Keine Quelle im Finance-Kern |

---

## 7. Zeitachsen und Unsicherheit (fef_04)

| Metrik/Logik | Zeitachse | Granularität (sinnvoll für später) | Unsicherheitsfaktoren |
|--------------|-----------|-----------------------------------|------------------------|
| Due-basierte AR | Kalenderdatum Fälligkeit | Tag/Woche/Monat als Aggregation | Teilzahlung, Mahnung, Insolvenz — nicht modelliert |
| Due-basierte AP | `due_date` | wie oben | `no_due_date`-Slice; AP-Regeln in `accounts-payable-service.ts` |
| Planned outflow | Prozesszeit `created_at` | Fenster wie heute | Nicht „expected payment date“ |
| Multi-Currency | — | — | RvL/Steering: Banner-Pattern (`RECEIVABLES_VS_LIABILITIES_PHASE_2.md`) |
| Cash-In vs Cash-Out | Gemeinsames Fenster | — | Asymmetrie, keine Bank-Vollständigkeit (`CASH_IN_VS_CASH_OUT_PHASE_2.md`) |

---

## 8. Kandidaten für spätere Module (fef_05)

| Modul (konzeptionell) | Zweck | Quellen | Readiness | Vorarbeit |
|----------------------|-------|---------|-----------|-----------|
| Expected Inflow (due) | Nur AR-offen nach Fälligkeit | Open Items | Mittel | MC-Regel, Labels |
| Expected Outflow (due) | Nur AP-offen nach Fälligkeit | AP-Service | Mittel | wie oben |
| Planned outflow timeline | Run-Positionen im Zeitfenster | `vendor_payment_run_items` | Mittel | UI-Warnung zu `created_at` |
| Observed vs. due (Referenz) | Vergleich Ist-Zahlungen vs. due-Summen | payments + open items | Niedrig | Definitionslücken |
| Szenario-Forecast | — | — | **Plus / nicht tragfähig** | Neue Produktdefinition |

---

## 9. Operative Drilldown-Ziele (fef_06)

| Modul/KPI-Kontext | Zielroute (Beispiele) | Reifegrad | Lücke für Forecast |
|-------------------|------------------------|-----------|---------------------|
| Open Items / Forderungen | `Routes.finance.openItems` | Hoch | Kein Forecast |
| AP Liste | `Routes.finance.accountsPayable` | Hoch | — |
| Zahlungseingänge | `Routes.finance.payments` | Hoch | — |
| Vendor Payment Runs | `Routes.finance.vendorPaymentRuns` | Hoch | — |
| Cash-In vs Cash-Out Phase 2 | `Routes.finance.cashInVsCashOutPhase2` | Hoch | Explizit ohne Forecast |
| RvL Phase 2 | `Routes.finance.receivablesVsLiabilitiesPhase2` | Hoch | Ohne Forecast |
| Zentrale Steuerung | `Routes.finance.centralSteering` | Hoch | Ohne Forecast |

---

## 10. Basic-vs-Plus-Scope (fef_07)

| Stufe | Inhalt |
|-------|--------|
| **Basic / Muss (später)** | Fachdefinition „Expected“ vs „Forecast“; eine due-basierte Read-only-Sicht **oder** eine klar beschriftete planned-outflow-Fensteransicht; Unsicherheitstexte; Drilldowns zu bestehenden Listen |
| **Später / optional** | Kombination mehrerer Erwartungsachsen unter gemeinsamen Warnregeln |
| **Plus** | Szenarien, Budget-vs-Ist, Multi-Entity-Konsolidierung, ML/Prognose — **nicht** aus aktuellem Finance-Kern ableitbar |

---

## 11. Priorisierte Vorarbeiten (fef_08)

| Priorität | Vorarbeit |
|-----------|-----------|
| **Must-have** | Produktdefinition: Was gilt als „Expected“ (due vs. Lauf vs. hybrid) und was ist explizit **kein** Forecast |
| **Must-have** | Multi-Currency- und `no_due_date`-Regeln für jede geplante Anzeige |
| **Wichtig** | Abgrenzung zu Projekt-„Budget-Forecast“ (aktuell Platzhalter) und Finance-Tenant-Ebene |
| **Wichtig** | Zeitachsen-Konsistenz (Stichtag vs. Bewegungsfenster) wie in `CASH_FLOW_FOUNDATION.md` |
| **Später/Plus** | Szenario-Engine, Budget-Import — neue Datenhaltung |

---

## 12. Empfehlung für den nächsten Block

1. **`if_not_ready`:** Gap-/Foundation-JSON mit: Begriffsdefinitionen, erlaubten Quellen pro „Expected“-Typ, verbotenen KPI-Interpretationen, MC-/Slice-Regeln.  
2. Erst danach: Implementierungs-JSON „Finance Forecast / Expected Cash Flows“ (falls fachlich freigegeben).  
3. **Nice-to-have:** UI-Kommunikation: jede due-basierte Summe als **„offen zum Stichtag / nach Fälligkeit gruppiert“**, nicht als „prognostizierter Bankbestand“.

---

## 13. Phase-2a-UI (Boundary/Display, kein Forecast-Ausbau)

Die sichtbare Route **Expected cash positioning** (`/dashboard/finance/expected-cash-flows`) wurde um **Boundary-/Display-Polish** ergänzt: keine Roh-Anzeige von Foundation-Metadaten (`foundationTier`/`readiness`/`reasonCode`), lokalisierte Scope-Hinweise, domänenspezifische **Mixed-Currency**-KPIs (dominante Währung bei mehreren ISO-Codes), optionaler **Observed-Referenz**-Block mit Links zu Trend-Hub und Cash Phase 2. Details: [FINANCE_EXPECTED_CASH_FLOWS_UI.md](./FINANCE_EXPECTED_CASH_FLOWS_UI.md).

---

## Referenzen (Repo)

- `src/lib/finance/open-items-service.ts`
- `src/lib/finance/accounts-payable-service.ts`
- `src/lib/finance/ap-liabilities-steering-service.ts`
- `src/lib/finance/cash-in-vs-cash-out-phase-2-service.ts`
- `docs/finance/CASH_IN_VS_CASH_OUT_PHASE_2.md`
- `docs/finance/CENTRAL_STEERING_PHASE_1.md`
- `docs/finance/RECEIVABLES_VS_LIABILITIES_PHASE_2.md`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx` (Platzhalter)
