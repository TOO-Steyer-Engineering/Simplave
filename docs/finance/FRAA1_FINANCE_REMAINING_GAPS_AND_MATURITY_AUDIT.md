# FRAA1 — Finance Remaining Gaps and Maturity Audit

**Version:** 1.0 (Repo-Stand geprüft: Navigation, Routen, `src/lib/finance/**`, relevante `src/lib/projects/**`-Finance-Abhängigkeiten, ausgewählte Migrationen, vorliegende Fachdokus)  
**Modus:** Nur Audit — **keine Implementierung** in diesem Schritt (vgl. `meta.mode: audit` im JSON FRAA1).  
**Bezug:** `based_on`-Liste und globale Regeln aus `FRAA1_finance_remaining_gaps_and_maturity_audit.json`.

---

## 1. Vorgehen (Repo-Inspektion)

| Bereich | Geprüft |
|---------|---------|
| Finance-Routen | `src/app/(main)/dashboard/finance/**` — u. a. `page.tsx`-Anzahl und Pfadlogik |
| Finance-Sidebar (Vertikalbaum) | `FinanceSectionTree.tsx` — welche Pfade erhalten VTG-08 |
| Haupt-Navigation (Sidebar) | `src/app/(main)/layout.tsx` — Finance-Einträge inkl. Plan/Budget |
| Finance-Logik | `src/lib/finance/**` — u. a. Payments, Open Items, Dunning-Brücke, Steering, Trend, Phase-2, Plan/Budget, BvA, Employee-Payment-Runs |
| Projects × Finance | `src/lib/projects/**` mit `plan-budget-lines-service`, `budget-vs-actual-service`, Cost-Forecast-Module; `commercials`-Karten und Links |
| Migrationen (Auswahl) | u. a. `finance_core`, `fpwp1_finance_payments`, `finance_receivables_dunning_bridge`, `fpbf1`/`fbsl1`, `fepr2` employee payment runs, `fptrm1` project finance read RLS |
| Dokumentation | `docs/finance/**`, relevante `docs/projects/**` — als Kontext, **verifiziert** gegen sichtbare Routen/Nav |

**Klassifikationsregel:** Ein Modul gilt nicht automatisch als „reif“, nur weil eine Route und eine Doku existieren; es zählen kanonische Quellen, **sichtbare** Navigation und **benannte** Grenzen/Deferred-Semantik im Code/UI.

---

## 2. Reifegrad-Matrix (Haupt-Substreams)

Skala (wie JSON): `blocked` → `foundation_only` → `minimally_operational` → `operationally_usable` → `visibility_reporting_mature` → `strong_for_current_phase`.

| Substream | Reifegrad | Kurzbegründung (Repo-Realität) |
|-----------|-----------|--------------------------------|
| **Receivables / Open Items / Dunning-Kohärenz** | `operationally_usable` | `open-items-service`, `receivables-dunning-coherence`, explizite Brücke `dunning-receivables-bridge-read` (Mapping-Zeilen; ohne Mapping bleibt Vor-Brücken-Stand — dokumentiertes deferred_semantics). |
| **Payments / Schreibpfad-Zahlungen** | `operationally_usable` | Migration FPWP1 (`finance_payments`), typisierte `finance-payment-write.ts`, Listen-UI `payments/page.tsx` mit Filtern; keine vollständige „Bank-Wahrheit“-Semantik beansprucht. |
| **Plan / Budget (Foundation)** | `minimally_operational` | Tabellen `plan_budget_*` (FPBF1/FBSL1), Services + `plan-budget/page.tsx` + Server Actions; fachlich begrenzte Soll-Quelle, kein Controlling-Mega-Hub. |
| **Budget vs. Actual / Szenarien** | `minimally_operational` bis `visibility_reporting_mature` | `budget-vs-actual-service`, Szenario-Default, UI mit ausgeschlossenen Ist-Quellen (u. a. kein Cash-Ist, kein AP im FBAS1-Kern laut Doku); stark **lesend** mit klaren Scope-Notes in UI/Doku. |
| **Projects — Finance-Tracking (Read)** | `foundation_only` bis `minimally_operational` | RLS/Tier `fptrm1`; Karten Commercials nutzen Finance-Services read-only; keine zweite Ausführungswahrheit. |
| **Projects — Cost-Forecast-Strang** | `foundation_only` bis `minimally_operational` | Mehrere `project-cost-forecast-*`-Module und Tests; an Plan/Budget-Lines und Tariff-/Assignment-Foundations gekoppelt; **kein** Employee-Payment-Run-Execution-Truth. |
| **Employee-Payment-Runs (FEPR1–5)** | `operationally_usable` | Kanonische Tabellen, Workflow, Readiness FEPR5, Reporting FEPR4; explizit **kein** Payroll/Bank-Nachweis. |
| **Vendor / AP / Vendor-Payment-Runs** | `operationally_usable` | Routen unter `finance-core-vendor-payment-runs`, `accounts-payable`, Reporting; in Hauptnav unter „Control“ mit `vendorPaymentRuns` verankert. |
| **Steering / KPI / Trend / Phase-2-Vergleiche** | `visibility_reporting_mature` bis `strong_for_current_phase` | Zentrale Steuerung, Trend inkl. Outflow-Serien, RvL/Cash Phase 2, Snapshot-Bundle; Grenzen in Doku (kein Netto-Mix, Multi-Currency-Regeln). |

---

## 3. Lücken nach Typ (Gap-Klassifikation)

| Gap-Typ | Beispiele / Beobachtungen |
|---------|---------------------------|
| **canonical_source_gap** | BvA: AP-/Vendor-Ist, Payroll, Cash-Zeitpunkt-Ist bewusst nicht im ersten Kern (FBAS1-Doku). |
| **workflow_gap** | Mahnwesen vs. Collections: UI vorhanden, aber kohärente End-to-End-„Arbeitsliste“ über mehrere Domänen hinweg nicht überall ein Block. |
| **reporting_gap** | Tiefe Analysen jenseits der dokumentierten Kennzahlen (z. B. Management-Netto) bewusst ausgeschlossen. |
| **ux_polish_gap** | Finance-**Vertikalbaum** (`FinanceSectionTree`) listet **nicht** `plan-budget` / `budget-vs-actual`; Hauptseitenleiste (`layout.tsx`) schon — **zwei Navigationsmuster** für dieselben Finanzflächen. |
| **architectural_debt** | Bewusst getrennte Wahrheiten (Finance vs. Projects Execution); keine automatische Vereinheitlichung ohne Migration. |
| **deferred_semantics** | Dunning-Brücke: ohne Mapping-Zeile „Vor-Brücken“-Stand; Employee-Runs: Status ohne Bank-/Payroll-Beweis; Trend: dokumentierte Scope-Lücken außerhalb Vendor-Run-Welt. |
| **permission_or_rls_gap** | Nicht systematisch als Blocker identifiziert; Finance-Read/Write für Kernpfade vorhanden (Detailprüfung pro Rolle nicht im Scope dieses Audits). |
| **cross_module_boundary_gap** | Projects ↔ Finance: Links und Filter (`projectId`, `scenarioId`, Monat) funktionieren; Projects bleibt Review/Steering, nicht zweite Finance-Execution. |

---

## 4. Als „für die aktuelle Phase ausreichend stark“ einzustufen

- **Trend & Vergleich / Outflow-Zeitreihen** (mit dokumentierten Grenzen).
- **Steering-Hubs** (Central Steering, Management Layer als Navigations-/Read-Hub, Snapshot).
- **Phase-2-Vergleichsflächen** (RvL, Cash-In vs. Cash-Out) mit expliziten Grenzen.
- **Employee-Payment-Runs** als kanonischer, nicht-payroll-/nicht-bank-beweisender Workflow.
- **Payments-Liste** und **Open-Items** als operative/visibility-Kernflächen.
- **Plan/Budget + BvA** als **Foundation-/Lesepfade** mit klarer Ausschlusskommunikation.

---

## 5. Risikobehaftet / noch nicht „fertig“

| Bereich | Risiko |
|---------|--------|
| **Budget-vs-Ist / Szenarien** | Erweiterung auf weitere Ist-Quellen oder „eine Zahl“-Management ohne Alignment erzeugt Semantik-Bruch. |
| **Expected Cash / Forecast-Sprache** | UI/Loader vorhanden; Narrativ „Forecast-Engine“ würde dokumentierte Grenzen verletzen. |
| **Dunning / Open Items** | Brücke ohne Mapping = fachlich korrektes, aber für Nutzer „uneinheitliches“ Bild ohne weitere UX. |
| **Projects Cost Forecast** | Viele Foundations; End-to-End-Produktreife abhängig von Datenhaltung und Tarife/Assignment — nicht automatisch gleichzusetzen mit Finance-Kernreife. |
| **Navigation** | Plan/Budget und BvA primär über **Haupt-Sidebar**, nicht über **Finance-VTG** — Discoverability-Risiko für Nutzer, die nur den inneren Baum nutzen. |

**Update (FFIN1):** Plan/Budget und Budget-vs-Actual sind im **Finance-Vertikalbaum** (`FinanceSectionTree`) unter dem Vertrieb-Block verlinkt; Vendor-Payment-Runs und -Reporting sind unter **Control** in der VTG-08 ergänzt. Siehe `docs/finance/FFIN1_FINANCE_FINALIZATION_AND_GAP_CLOSURE_BEFORE_NEXT_MAJOR_BLOCK.md`.

---

## 6. Priorisierte nächste Schritte (Roadmap)

| Rang | Vorschlag | Rationale (Hebel) | Primärer Gap-Typ |
|------|-----------|---------------------|------------------|
| **1** | **IA-Kohärenz Plan/Budget + BvA:** Einheitliche Sichtbarkeit im Finance-Vertikalbaum **oder** explizit dokumentierte „nur Hauptnav“-Regel und ggf. Querverlinks in `FinanceSectionTree` | Höchster UX-/Boundary-Hebel bei geringem Risiko; vermeidet „versteckte“ Finanzseiten | `ux_polish_gap`, `cross_module_boundary_gap` |
| **2** | **Trend / Outflow — dokumentierte Gap-Closure** (Scope außerhalb Vendor-Run-Welt oder UI-Schließung laut Gap-Bundle) | Strategisch in `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` vorgemerkt; Repo-Anker vorhanden | `architectural_debt` / `deferred_semantics` (kontrolliert schließen) |
| **3** | **Operative AR-Schicht** (Open Items / Mahn-„Arbeitsliste“) eng scoped, ohne Reporting-Gesamtwahrheit | Hoher operativer Nutzen; baut auf vorhandenen Services auf | `workflow_gap` |
| **4** | **Projects Cost Forecast — Stabilisierung** (Read-Model, Berechnung, sichtbare Grenzen) vor großer Feature-Erweiterung | Viele Foundations; ohne Konsolidierung steigt Risiko versteckter Annahmen | `canonical_source_gap` / `deferred_semantics` |
| **5** | **BvA / Plan — nur nach eigenem Alignment** weitere Ist-Quellen (z. B. AP) oder Cash-Semantik | Nur mit eigenem JSON/Doku; sonst Semantikbruch | `canonical_source_gap` |

---

## 7. Gesamteinschätzung: Finance-Block „Fertigstellung“

**Grobe Schätzung: ca. 55–65 %** eines **gesamten** Finance-Produktblocks (operative Tiefe + Reporting + kanonische Vollständigkeit + UX-Kohärenz über alle Stränge), **nicht** als technisch „55 % Code-Zeilen“, sondern als **funktionale Reife** relativ zu einem vollständigen ERP-Finanzkern.

**Begründung:** Große **visibility/reporting**- und **steering**-Flächen sind mit **expliziten Grenzen** produktionsnah; **operative** Kernflächen (Invoices, Payments, AP, Vendor Runs, Employee Runs, Open Items) sind **breit** vorhanden, aber **Budget/Forecast/Plan** und **Projects**-Forecast bleiben **bewusst** partial; **Cross-Nav** und **semantische** Erweiterungen ohne neue Alignment-Dokus wären die größten Reifehemmnisse.

---

## 8. Stop-/Konsistenz-Check (JSON)

- **Repo vs. ältere Pläne:** `FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md` bleibt konsistent mit sichtbarem Trend/Outflow-Stand; keine Blockade für eine Reifebewertung.
- **Kanonische Tabellen:** Für die genannten Stränge sind Migrationen benennbar; **kein** Abbruch der Bewertung.
- **Routen:** Finance-Hauptbereich unter `/dashboard/finance/**` umfangreich; Plan/Budget und BvA sind **in der Haupt-Sidebar** unter Finanzen eingetragen (`layout.tsx`).

---

## 9. Definition of Done (FRAA1)

- [x] Aktueller Reifegrad-Audit vorhanden (dieses Dokument).
- [x] Haupt-Substreams nach Reife klassifiziert.
- [x] Lücken nach Typ klassifiziert.
- [x] Priorisierte Roadmap (ohne reine Chronologie).
- [x] Gesamtschätzung mit Begründung.
- [x] **Kein Code** hinzugefügt — **Lint/Build in diesem Schritt nicht ausgeführt** (audit-only).

---

## 10. Referenzen (Auszug)

- `docs/finance/FINANCE_NEXT_MAJOR_BLOCK_PRIORITIZATION_AUDIT.md`
- `docs/finance/FEPR1_FINANCE_EMPLOYEE_PAYMENT_RUN_VISIBILITY_FOUNDATION.md` … `FEPR5_FINANCE_EMPLOYEE_PAYMENT_RUN_POSTING_EXPORT_COMPLETION_POLISH.md`
- `docs/finance/FPWP1_FINANCE_PAYMENTS_WRITE_PATH_FOUNDATION.md`
- `docs/finance/FDRCF1_FINANCE_DUNNING_RECEIVABLES_COHERENCE_FOUNDATION.md`, `DUNNING_RECEIVABLES_MAPPING.md` (Brücke im Code: `dunning-receivables-bridge-read.ts`)
- `docs/finance/FPBF1_FINANCE_PLAN_BUDGET_FOUNDATION.md`, `FBAS1_FINANCE_BUDGET_VS_ACTUAL_FOUNDATION.md`
- `docs/projects/PCFF1_PROJECTS_COST_FORECAST_FOUNDATION.md` und nachgelagerte PC*-Dokus (laut JSON `based_on`)
