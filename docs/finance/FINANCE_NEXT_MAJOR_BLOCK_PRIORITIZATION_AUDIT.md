# Finance — Priorisierung des nächsten großen Fachblocks (Repo-Audit)

**Version:** 2026-03-28 (Querverweis Governance-Strang Vendor Payment Runs — Closure)  
**JSON:** `finance_next_major_block_prioritization_audit.json` v1.0.0  
**Modus:** Nur Audit — **keine Implementierung** (vgl. `meta.mode: audit_only`, `hard_rules`: keine Migrationen, kein Umbau bestehender Dateien).

---

## 1. Executive Summary

Nach dem **fortgeschrittenen Stand** von Snapshot-Bundle, Export-/Boundary-Polish und konsolidierten Payment-CSV-Pfaden (`docs/finance/FINANCE_SNAPSHOT_BUNDLE.md`, `docs/finance/FINANCE_CSV_EXPORT_BOUNDARIES.md`, gemeinsame Matrix `financePaymentsLedgerRowsFromDb`) ist der nächste **große** Finance-Ausbau am sinnvollsten dort zu setzen, wo **Foundation + sichtbare UI** bereits vorhanden sind **und** ein **klar begrenzter** nächster Schritt ohne Management-Gesamtwahrheit beschrieben ist.

**Repo-Stand Trend/Outflow (aktualisiert):** Auf `trend-comparison` existieren **Cash-In-Trend**, **Outflow-Zeitreihe** (`cash_out_executed`, Loader `finance-outflow-time-series-loader`), **separater Planned-Block** (`FinanceTrendPlannedOutflowSection`, `created_at`), **Kontext-KPIs** und **Outflow-Polish** (`outflowPolish.*`). Die generische Trend-Foundation (`finance-trend-comparison-foundation.ts`) ist für **`cash_out_executed`** mit der Outflow-Achsen-Policy **ausgerichtet** (Granularität Tag/Woche/Monat erlaubt); **`planned_outflow`** / **`expenses_recorded`** bleiben in dieser API ohne zentrale Balken-Serie — siehe `FINANCE_TREND_COMPARISON_FOUNDATION.md`. Das Gap-Bundle (`FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md`) bleibt maßgeblich für weitere Stränge (Expected/Forecast-Begriffe, Management), **ohne** Widerspruch zur sichtbaren Outflow-Serie.

**Kernurteil:** Der **beste Kompromiss aus Produktmehrwert, Klarheit und Risiko** ist ein **nächster strategischer Block** zur **Vertiefung Trend & Vergleich / Outflow-Zeitreihen** unter strikter Einhaltung der dokumentierten Grenzen (keine Vermischung von Metriken im selben Chart, Multi-Currency-Regeln, Scope-Lücke Run-Welt). Alternative mit hohem operativen Wert, aber **geringerer** fachlicher „Ein-Block“-Abgrenzung: **Vertiefung operativer AR/AP-Drilldowns** (viele Einzelflächen).

**Reporting / Management / Snapshot:** Normativer Spiegel in [FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md](./FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md) — kein zusätzlicher KPI-Hub; Verweise in anderen Dokus sind darauf bereinigt.

**FFEC0 (Forecast / Expected Cash Flows — Phase-0-Alignment):** Fachlicher Scope für einen **engen** Forecast-Kern (erwartete Zahlungsströme aus repo-nahen AR-/AP-/Run-Signalen; **kein** Budget/Szenario/Treasury-Mega-Hub) in [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md). **Ersetzt** die strategische Priorisierung in §4.1 **nicht**; die Reihenfolge der Umsetzung bleibt **separate** Entscheidung.

**FFEC1 (Implementierung):** Read-only Expected-Cash-Flows-Kern auf `expected-cash-flows` — [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md); **kein** Forecast-Engine-UI, **keine** implizite FSML-Öffnung.

**FFEC2 (Closure):** Formeller Abschluss desselben Kerns (Microcopy, sichtbare Grenzen, Deep-Link-/Basisrouten-Klarstellung) — [FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md](./FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md). Budget-vs-Ist, Szenarien, Treasury und erweiterte BI sind **explizit** nicht Teil dieses Blocks; der **nächste** große Schritt ist ein **eigenes** Alignment oder ein anderer Major-Block — **nicht** eine implizite FFEC-Fortsetzung.

**FBAS0 (Budget-vs-Ist / Planwerte / Szenarien — Phase-0-Alignment):** Enger Alignment-Schritt mit Repo-Prüfung der Datengrundlagen und Optionen A/B/C — [FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md](./FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md). **Ersetzt** die strategische Priorisierung in §4.1 **nicht**; nach FBAS0 folgt entweder ein **eigenes** Phase-1-JSON oder eine **transparente** Entscheidung fehlender Voraussetzungen — **keine** automatische Controlling-/Planning-Plattform.

**FPBF0 (Plan / Budget Foundation — Phase-0-Alignment):** Vorgelagerte **kanonische monetäre Soll-Quelle** (Zeitraum, Legal Entity, Projekt) vor Budget-vs-Ist — [FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md](./FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md). **Kein** UI/Migration in diesem Dokument; **kein** Budget-vs-Ist-Vergleich in diesem Strang — **ersetzt** §4.1 **nicht**.

**FPSL0 (Finance + Projects — Source Logic Foundations Gap Audit):** Repo-nah geprüft, welche **Ursprungslogiken** (Erfassung, Erzeugung, Zahlungen, Projektbezug) **vor** FPBF1/FBAS1 belastbar sind — [FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md](./FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md). **Keine** Implementierung in FPSL0; dient der **Priorisierung vorgelagerter Foundations** (z. B. Cash-In-Schreibpfad, Projekt auf Rechnung, Dunning-Kohärenz).

**FPIBAT0 (Finance + Projects — Invoice Boundary, Approval and Tracking — Phase-0-Alignment):** Fachliche **Boundary** Finance vs. Projects (Ursprung vs. Sicht/Review/Tracking), Optionen A/B/C mit **Präferenz A**, Repo-Hinweise zu **Projektrollen** und **Freigabe-Andockpunkten** — [FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md](./FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md). **Kein** UI/Migration/Approval-Implementierung; **ersetzt** §4.1 **nicht**, liefert die **Zielverteilung** vor FPBF1/Projekt-Freigabe-Foundation.

---

## 2. Kandidaten-Inventar

Große Ausbauoptionen **nach** Snapshot/Export, geordnet nach **Foundation**, **sichtbarer UI**, **Boundary-Reife** und **Produktnähe** (nur mit Repo-Beleg).

| Kandidat | Foundation (Repo) | UI / Code | Boundary-/Produktnähe | Kurzfazit |
|----------|--------------------|-----------|------------------------|-----------|
| **A. Trend & Vergleich / Outflow-Zeitreihen (Vertiefung)** | `finance-outflow-time-series-foundation.ts`, `finance-trend-comparison-foundation.ts` (Granularität `cash_out_executed` aligned), Gap-Bundle `FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md` | `trend-comparison/page.tsx`, `FinanceOutflowExecutedSeriesSection`, `FinanceTrendPlannedOutflowSection`, Doku `FINANCE_OUTFLOW_TIME_SERIES_UI.md` | Sichtbare Grenzen: Balken nur `cash_out_executed`; geplant separat; Scope-Gap dokumentiert; kein Netto | **Hoch** readiness, **klar** abgrenzbarer nächster Schritt |
| **B. Expected Cash Positioning (größerer Ausbau / „Phase 3“)** | `finance-expected-forecast-foundation.ts`, `FINANCE_EXPECTED_CASH_FLOWS_UI.md` | `expected-cash-flows/page.tsx`, Loader/Query in Doku genannt | Explizit **kein** Forecast-Engine-UI; Expected nur `expected_candidate` / `expected_limited` | **Hoch** readiness, aber **hohes** Risiko bei „Forecast“-Narrativ; Mehrwert eher **inkrementell** statt ein großer neuer Block |
| **C. Management Layer Phase 2 (Erweiterung)** | `finance-management-layer-foundation.ts` | `management-layer-phase-2/page.tsx`, `FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md` | Navigation only, keine neue KPI-Wahrheit | Bereits als **Hub** umgesetzt; weiterer Ausbau schnell **IA-/Duplikat**-riskant |
| **D. Phase-2-Vergleiche (RvL / Cash-In vs Cash-Out)** | `FINANCE_TREND_COMPARISON_PANEL.md`, Phase-2-Dokus | `receivables-vs-liabilities-phase-2/page.tsx`, `cash-in-vs-cash-out-phase-2/page.tsx` | Asymmetrie, keine Netto-KPI (Doku) | **Solide** Flächen; nächster Schritt oft **UX/Drilldown** statt neuer Kernlogik |
| **E. Export-/Reporting außerhalb Snapshot** | `FINANCE_CSV_EXPORT_BOUNDARIES.md`, `docs/internal/exports_audit.md` | CSV-Routen unter `open-items`, `payments`, `finance-plus-receivables-analytics` | Boundary-Preamble, kein Management-Rollup | Kürzlich konsolidiert — **weitere** Vertiefung **mittlerer** strategischer Impact vs. Aufwand |
| **F. Operative AR/AP/Cash-Spezialisierung** | Teilweise in Steering/AP-Liabilities | `open-items`, `ap-liabilities-steering`, Vendor-Payment-Runs, `payments` | Stark verteilt; viele Kern-Transaktionsflächen | **Sehr hoher** Nutzen langfristig, aber **kein** einzelner klarer „Major Block“ ohne Scope-Fix |

---

## 3. Readiness-/Wert-/Risiko-Matrix

Skala: **Readiness** (Foundation+UI), **Produktwert** (fachlicher Mehrwert), **Risiko** (Boundary-Verletzung, Forecast-Falle, IA-Duplikat). Einschätzung **relativ** innerhalb der Kandidaten.

| Kandidat | Readiness | Produktwert | Risiko | Begründung (kurz) |
|----------|-----------|-------------|--------|-------------------|
| **A. Trend / Outflow-Vertiefung** | Hoch | Hoch | Mittel–niedrig | Erste Serie live; Gap-Bundle und UI-Doku definieren nächste Schritte und Verbote |
| **B. Expected „Phase 3“** | Hoch | Mittel | Hoch (Kommunikation) | UI bereits dicht; „mehr Expected“ leicht in Forecast-Sprache abrutschen |
| **C. Management Layer+** | Hoch | Mittel | Mittel | Gefahr zusätzlicher Karten ohne neuen Informationsgehalt |
| **D. Phase-2-Seiten** | Hoch | Mittel | Niedrig | Grenzen etabliert; Mehrwert oft Polish/Drilldown |
| **E. Export/Reporting+** | Hoch | Mittel | Niedrig | Regeln etabliert; Diminishing returns nach Konsolidierung |
| **F. Operativ AR/AP breit** | Uneinheitlich | Sehr hoch | Hoch (Scope) | Viele Module, „ein“ JSON schwer abgrenzbar |

---

## 4. Empfehlung für den nächsten großen Block

### 4.1 Primärempfehlung

**Nächster strategischer Audit-/Implementierungs-Block (JSON):** Fokus **Trend & Vergleich — Outflow-Zeitreihen / Bewegungsfenster** mit einem **expliziten** Ziel aus dem Gap-Bundle: weitere **foundation-konforme** Metriken oder **dokumentierte** Scope-/UI-Schließung (z. B. Umgang mit der in `FINANCE_OUTFLOW_TIME_SERIES_UI.md` genannten **Scope-Lücke** außerhalb der Vendor-Run-Welt), **ohne** Kombination inkompatibler Zeitanker in einem Chart und **ohne** Cross-Domain-Netto.

**Begründung:** `FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md` listet Outflow-Zeitreihen als ersten Strang; die UI-Doku bestätigt bereits eine implementierte Metrik und klar benannte Grenzen — das ist der **enger gefasste** nächste „Major“-Hebel mit **Repo-Anker**, nicht Spekulation.

### 4.2 Sekundärempfehlung

Wenn das Produkt **operative Einziehbarkeit** priorisiert: ein **separater**, eng scoped **JSON-Block** für **Open Items / Mahn-/Collections**-Oberfläche (an bestehende `open-items-service`, `receivables-priority`) — bewusst **nicht** als Reporting-Gesamtwahrheit, sondern als Arbeitsliste/Workflow (mit Boundaries analog zu bestehenden Callouts).

### 4.3 Nicht empfohlen als „nächster großer Block“ (Stand jetzt)

- Ein **Forecast-Engine-** oder **Management-Netto-**Block — widerspricht den dokumentierten Ausschlüssen (`FINANCE_EXPECTED_CASH_FLOWS_UI.md`, `FINANCE_TREND_COMPARISON_PANEL.md`, Gap-Bundle).
- Ein weiterer **reiner Export-Block** unmittelbar nach CSV-Konsolidierung — eher **Feintuning** statt strategischer Großblock (außer es gibt neue **fachlich abgegrenzte** Exportfamilie mit eigenem Audit).

### 4.4 Governance-/Auditability (Phase-0-Alignment) — Vendor-Payment-Strang **geschlossen**

Neben der strategischen Priorisierung des **nächsten großen** Blocks (§4.1) existiert `FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md` (Scope/No-Gos). Die **erste** repo-nahe Umsetzung zu **Modell B** (**Vendor Payment Runs** — Freigaben, Release, Export/SEPA-Guard, run-scoped Auditability) ist in `FINANCE_VENDOR_PAYMENT_GOVERNANCE_PHASE1_IMPLEMENTATION.md` **implementiert** und dort per **Closure** für den vorgesehenen engen Scope als **abgeschlossen** dokumentiert (**keine** Migration; **kein** ausstehender „globaler Governance-Hub“ als Folgearbeit aus diesem Strang).

**Lesart:** Der **nächste** strategische Finance-Schwerpunkt bleibt §4.1 (bzw. §4.2) — **nicht** die Annahme, ein **breiter** Governance-/Compliance-Block stehe als **offenes** Großprojekt unmittelbar an. Das Alignment-Dokument dient weiterhin der **Abgrenzung**; künftige Governance außerhalb Vendor Payment Runs nur mit **eigenem** Scope-JSON.

---

## Quellen (Repo)

- `docs/finance/FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md`
- `docs/finance/FINANCE_EXPECTED_CASH_FLOWS_UI.md`
- `docs/finance/FINANCE_OUTFLOW_TIME_SERIES_UI.md`
- `docs/finance/FINANCE_TREND_COMPARISON_FOUNDATION.md`
- `docs/finance/FINANCE_MANAGEMENT_LAYER_PHASE_2_UI.md`
- `docs/finance/FINANCE_MANAGEMENT_LAYER_PHASE_2_AUDIT.md`
- `docs/finance/FINANCE_TREND_COMPARISON_PANEL.md`
- `docs/finance/FINANCE_KPI_BLOCK_COMPLETION_AUDIT.md`
- `docs/finance/FINANCE_COMPLIANCE_GOVERNANCE_AUDITABILITY_OPERATIONS_PHASE0_ALIGNMENT.md`
- `docs/finance/FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md` (Zuschnitt Steuerungs-/Management-Ebene Phase 1; **nicht** Ersatz für die strategische Reihenfolge in §4.1)
- `docs/finance/FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md` (FSML1 — Executive-Dashboard auf `central-steering`, gemeinsame Loader mit Trend & Vergleich)
- `docs/finance/FINANCE_STEERING_MANAGEMENT_LAYER_PHASE2_CLOSURE.md` (FSML2 — Polish, Deep-Link-Kohärenz, **formaler Abschluss** des Steering-/Management-Basic-Kernblocks; kein Forecast/Budget/BI-Bündel)
- `docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md` (FFEC0 — Forecast-/Expected-Cash-Flows-Scope; **ersetzt** §4.1 nicht)
- `docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md` (FFEC1 — read-only Kern auf `expected-cash-flows`)
- `docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE2_CLOSURE.md` (FFEC2 — formaler Abschluss / Boundary-Lock)
- `docs/finance/FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md` (FBAS0 — Budget-vs-Ist / Plan / Szenarien, Alignment-only)
- `docs/finance/FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md` (FPBF0 — monetäre Plan-/Budget-Foundation, Alignment-only)
- `docs/finance/FINANCE_PROJECTS_SOURCE_LOGIC_FOUNDATIONS_GAP_AUDIT.md` (FPSL0 — Quelllogik-/Lücken-Audit vor FPBF1/FBAS1)
- `docs/finance/FINANCE_PROJECTS_INVOICE_BOUNDARY_APPROVAL_TRACKING_PHASE0_ALIGNMENT.md` (FPIBAT0 — Finance/Projects-Boundary, Freigabe/Tracking; Alignment-only)
- `docs/finance/FINANCE_REPORTING_MANAGEMENT_SNAPSHOT_AUDIT.md`
- `src/lib/finance/finance-core-nav.ts`
- `src/lib/routes.ts` (Finance-Routen)
