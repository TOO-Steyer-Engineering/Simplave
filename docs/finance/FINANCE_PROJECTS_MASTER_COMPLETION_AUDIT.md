# Finance + Projects — Master Completion Audit

**Audit-ID:** `easy_erp_finance_projects_master_completion_audit_v1`  
**Quelle:** `finance_projects_master_completion_audit.json`  
**Modus:** Nur Analyse und Dokumentation — **keine** produktiven Codeänderungen im Audit-Durchlauf (Deliverables: Berichte + Registry-Datei).  
**Sprache Bericht:** Deutsch  
**Stand Messungen:** 2026-04-13 (Repo `/Users/erika.musterfrau/Documents/Github/Easy_ERP`)

**Verknüpfte Artefakte:**  
- `FINANCE_PROJECTS_MASTER_COMPLETION_MATRIX.md`  
- `FINANCE_PROJECTS_MASTER_GAPS_AND_NEXT_STEPS.md`  
- `src/lib/finance/finance-projects-master-completion-audit-scope.ts`

---

## 1. Executive Summary

Der **Finance-Steering-Block (A1–A12d)** ist im Repository **weitgehend abgeschlossen**: kanonische Navigations-SoT (`FINANCE_NAV_TREE_CORE_ORDER` / `FinanceSectionTree`), zentrale Steuerungsseiten, umfangreiche **Lib-Tests (85 Dateien)** und **UI-Tests für Steering-Komponenten (8 Dateien)**, External-Delivery-APIs (`outbox`, `digest`), Settings **Steering-Ops** sowie **Go-Live-/Remote-Dokumentation** (getrennt von diesem Gesamt-Audit).

**Operatives Finance** (Rechnungen, AP, Open Items, Zahlungen, Belege, Vendor Runs, FEPR) ist **funktional breit geroutet** (**82** `page.tsx`), mit **vielen** bereichsspezifischen Lib-Tests — jedoch ohne in diesem Audit geführten vollständigen Nachweis, dass jede Oberfläche dieselbe Testtiefe wie Steering hat.

**Projects** (**55** `page.tsx`) bietet einen vollständigen Workspace; **Projekt-Commercials** bindet **kanonische** Projekt-Finanzdaten (`project-finance-read-model.ts`, `finance_invoices` + Projektachsen-Freigabe) und **Stunden-/monetären Forecast** (`project-hours-forecast-commercials-read-model.ts`, UI-Karten mit `formatCurrencyRegional`) **sichtbar unter** `/dashboard/projects/[id]/commercials` mit `requireProjectsRead`. **Lib-Tests Projects: 17 Dateien** — deutlich weniger Fläche pro Route als Finance.

**Integration Finance ↔ Projects:** Über **Projekt-ID** und gemeinsame Finanztabellen/Freigaben; keine zweite Rechnungs-Wahrheit in den geprüften Read-Models dokumentiert. **Vergleich Forecast vs. Ist** ist über **getrennte** Module (z. B. `ProjectBudgetVsActualCard`, Forecast-Karten) adressiert; ein **einziger** zusammengeführter KPI-Dashboard-Block ist **nicht** als alleinige Wahrheit im Code behauptet.

**Go-Live:** Finance-Steering-Delivery bleibt **go-live-offen** ohne Remote-Migrations-, Cron- und Provider-Nachweis (s. bestehende Go-Live-Dokus). **Gesamtblock Finance+Projects:** ebenfalls **go-live-offen** aus Betriebssicht, auch wenn **lokal** Builds/Tests grün sein können.

**Gesamtstatus (Prozentband):** **ca. 72–82 %** „funktional und repo-seitig weit tragfähig“ — mit großer Spannweite: **Steering oben**, **Projects-Berichte/Operativa unten** in Test- und Doku-Dichte. Kein exakter Prozentwert ohne Gewichtung; Band spiegelt **Repository-Reife**, nicht Produktionsbetrieb.

---

## 2. Prüfmethodik und Grenzen

| Aspekt | Vorgehen | Grenze |
|--------|----------|--------|
| Routen / Pages | `glob` `**/dashboard/finance/**/page.tsx`, `projects/**/page.tsx`; Abgleich mit `Routes` in `src/lib/routes.ts` | Kein manueller Klick-Test aller Seiten |
| Kanonische Quellen | Lesen von Primär-Libs (`finance-*`, `project-*-read-model`); Querverweis auf bestehende Specs (`FINANCE_STEERING_BASIC_SPEC.md`, FP*/FPCF*-Docs) | Keine Zeile-für-Zeile-Review aller 318 Migrationen |
| Grafiken/KPI | Stichprobe Steering + Commercials + Doku „Route Inventory“ | Nicht jede Chart-Komponente einzeln auf Datenquelle geprüft |
| Rechte/RLS | `grep`/`read` von `requirePermission`, `requireProjectsRead`; Hinweis auf RLS in SQL | **Kein** vollständiges RLS-Audit |
| Tests | Zählung `src/lib/finance/__tests__`, `src/lib/projects/**/*.test.ts`, `src/components/finance/*.test.tsx` | Kein Coverage-Report |
| Remote/Prod | Nicht verfügbar | Aussagen = **lokal / Repo** oder **explizit go-live-offen** |

**Unterschied sicher geprüft / angenommen / offen:** In diesem Dokument mit Formulierungen wie „nachgewiesen im Repo“, „wahrscheinlich (nicht verifiziert)“, „Betrieb offen“ gekennzeichnet.

---

## 3. Vollständige Modul-/Scope-Liste

Die **kanonische Registry** mit Evidence-Pfaden: `src/lib/finance/finance-projects-master-completion-audit-scope.ts` (`FINANCE_PROJECTS_MASTER_AUDIT_MODULES`).

**Kurzliste der Buckets (JSON):**

1. Finance Steering inkl. Ops/Go-Live-Doku  
2. Finance Overview / IA / Handoffs  
3. Receivables / Open Items / Dunning  
4. Liabilities / AP / Vendor Payment Runs  
5. Payments / Payment Confirmations / FEPR  
6. Expense / Documents / Registry  
7. Project Finance / Commercials  
8. Project Hours Forecast / monetär / PCAF  
9. Ist-Stunden / Abrechnung / Forecast-Bezug (über Projekt-Workspace + Karten)  
10. Project Dashboards / Reports / Portfolio  
11. Exports / PDF / CSV  
12. Notifications / Workflow / Delivery / Diagnostics  
13. Cross-module permissions  

**Bestehende Inventar-Dokumentation (zuordnen):**  
`docs/finance/FINANCE_PROJECTS_ROUTE_PAGE_INVENTORY_AUDIT.md` (Finance/Projects-Routen, Exporte), weitere FP*/FPCF*/FINANCE_PROJECTS_*-Specs im gleichen Ordner.

---

## 4. Statusmatrix pro Modul

Siehe **`FINANCE_PROJECTS_MASTER_COMPLETION_MATRIX.md`** (MPA-02) — kompakte Tabelle mit Statusvokabular pro Spalte.

---

## 5. Grafiken/KPIs/Schnittstellen-Abgleich

### 5.1 Finance Steering / Vergleichsflächen

- **Primärquellen:** `finance-steering-single-view-*`, `finance-trend-comparison-*`, `finance-management-layer-loader.ts`, `central-steering-*` (jeweils unter `src/lib/finance/`).  
- **Routing:** `FINANCE_NAV_TREE_CORE_ORDER` in `finance-core-nav.ts` ↔ `FinanceSectionTree.tsx`.  
- **Tests:** Viele `__tests__/finance-steering-*.test.ts`, `finance-trend-comparison-*.test.ts`.  
- **Bewertung:** **Weitgehend abgeschlossen** hinsichtlich „eine kanonische Query-Wahrheit pro dokumentiertem Surface“ (laut Specs und Testnamen); **kein** Nachweis identischer Tiefe für jede Drilldown-Zelle.

### 5.2 Operative Finance

- Listen/Detailseiten angebunden; **Exports:** **16** `route.ts` unter `src/app/(main)/dashboard/finance/` (u. a. PDF-Rechnung, CSV Open Items/Payments/Customers/AP, Vendor-Run JSON/XML).  
- **Bewertung:** Schnittstellen **technisch vorhanden**; produktive Nutzbarkeit abhängig von Auth/RLS und Deployment — **go-live-offen**.

### 5.3 Projects — Commercials / Forecast

- **`commercials/page.tsx`** lädt `loadProjectFinanceReadModel`, `loadProjectHoursForecastCommercialsSnapshot`, `loadEffectiveRegionalSettings`.  
- **Karten:** `ProjectHoursForecastCommercialsCard`, `ProjectFinanceTrackingOverview` nutzen **`formatCurrencyRegional`** für monetäre Forecast-Anteile.  
- **Verknüpfung Forecast ↔ Finanztracking:** `ProjectFinanceTrackingOverview` erhält optional `hoursForecastSnapshot` — **gemeinsame Projektbasis**, keine zweite Rechnungsaggregation.  
- **Befund Anzeige-Währung:** In `ProjectFinanceTrackingOverview.tsx` wird `primaryCurrency` aus **erster Rechnung** oder Fallback **`"EUR"`** gesetzt — **expliziter Default für leere Listen**, keine Multi-Currency-Gesamtsumme behauptet; dennoch für reine FX-Projekte ohne Rechnungen als **UX-/Klarstellungsrisiko** zu prüfen.

### 5.4 Interne Modulgrenzen (JSON D8)

- **Projects Hub KPIs:** `loadProjectsHubDashboardKpis` → `project_milestones`, `finance_invoice_project_approvals` (Kommentar: kanonische Tabellen).  
- **Extern:** Mail/Delivery über Steering-Outbox (s. API-Routen); **Push** laut Projektkontext **Stub**.

---

## 6. Rechte-/Rollen-/Policy-Bewertung

| Mechanismus | Nachweis im Repo | Bewertung |
|-------------|------------------|-----------|
| Server-Gates | `requireProjectsRead` auf `commercials/page.tsx`; diverse Finance-Seiten mit `finance.read` (vgl. Route-Inventory-Audit) | **teilweise abgeschlossen** (nicht jede Seite im Audit einzeln geöffnet) |
| Steering-Ops | `finance.manage` (laut bestehender Doku/Tests; Settings-Pfad `dashboard/settings/finance/steering-ops`) | **weitgehend** für Ops-UI |
| RLS | Policies in `supabase/migrations` | **go-live-offen** ohne Matrix |

**Management-/Controlling-Rollen:** Spezifische „Projektleiter vs. Controller“-Matrix **nicht** in diesem Audit aus dem Code extrahiert — **offen** für gezieltes Review.

---

## 7. Workflow/Delivery/Ops-Reife

| Bereich | Repo-Nachweis | Reife |
|---------|---------------|-------|
| Outbox | `src/app/api/finance/steering/external-delivery/outbox/route.ts` | **lokal fertig** |
| Digest | `…/digest/route.ts` | **lokal fertig** |
| Steering-Ops UI | `steering-ops/page.tsx`, `SteeringOpsA12aPanel.tsx` | **lokal fertig** |
| Release-Readiness | `finance-steering-a12d-release-readiness.ts` + Tests | **lokal fertig** |
| Cron/Secrets/Remote | Go-Live-Dokus | **go-live-offen** |

**Bewertung:** Workflow/Delivery für **Finance Steering** ist **implementierungsreif im Repo**; **betriebliche Vollständigkeit** nicht behauptet.

---

## 8. Go-Live-Readiness getrennt nach lokal vs. remote

| Dimension | Lokal (Repo) | Remote/Ops |
|-----------|--------------|------------|
| Code Steering A12* | weitgehend vorhanden | gleicher Stand muss deployed sein |
| DB-Schema | Migrationen im Repo (318 SQL-Dateien) | **Abgleich remote obligatorisch** |
| E-Mail/Delivery | Resend/From/Cron dokumentiert | **ohne Nachweis nicht go-live-ready** |
| Projects Commercials | Read-Models + UI | Tenant-Daten + RLS |
| Gesamturteil „Finance+Projects live“ | **nicht** allein aus Repo ableitbar | **go-live-offen** |

---

## 9. Priorisierte Restlücken

Siehe **`FINANCE_PROJECTS_MASTER_GAPS_AND_NEXT_STEPS.md`** (MPA-04) — getrennt **blocker / required / later**.

Kurz: Remote-Steering-Delivery, RLS-Gesamtnachweis, Duplikat `page 2.tsx`, Smoke-Erweiterung Projects+Finance, stichprobenweise Regionalformatierung.

---

## 10. Ehrliches Gesamturteil: Was ist wirklich abgeschlossen?

### 10.1 Getrennte Bewertung (JSON `final_decision_format`)

| Segment | Urteil |
|---------|--------|
| **Finance Steering** | **Weitgehend abgeschlossen** im Repo (Features + Tests + Ops-UI + Go-Live-**Doku**); **Go-Live-Ausführung offen**. |
| **Übriges Finance** | **Weitgehend bis teilweise** — viele Module mit Tests, uneinheitliche Tiefe; **kein** Gesamtnachweis „fertig“. |
| **Projects** | **Teilweise bis weitgehend** — starker Commercials/Forecast-Strang; Reports/Portfolio **dünner** getestet. |
| **Gemeinsame Integrationen** | **Weitgehend konsistent** auf Read-Model-Ebene (Projekt-ID, Freigaben, Forecast-Karten); **kein** vollständiger End-to-End-Nachweis. |

### 10.2 Liste „ehrlich abgeschlossen“ (Repo-Sinn)

- Kanonische **Finance-Kern-Navigation** und **Steering-Einstiege** (inkl. `finance-core-nav` + Tree).  
- **Steering Single-View + zugehörige Lib-/UI-Testabdeckung** (relativ zum restlichen System hoch).  
- **External Delivery API** (Outbox/Digest) **als Codepfad**.  
- **Projekt-Commercials**: Finance Read Model + Hours-Forecast-Karte + Regionalformat für monetäre Teile **nachweisbar verkabelt**.  
- **Projects Forecast-/Kosten-Libs** mit **breiten Unit-Tests** im `project-cost-forecast`-Cluster.

### 10.3 Liste „vor Abschluss noch notwendig“

- **Remote:** Migrationen, Cron, Mail-Provider für Steering-Delivery.  
- **Sicherheit:** RLS-/Rollen-Matrix (Stichprobe reicht nicht für „abgeschlossen“).  
- **Hygiene:** `page 2.tsx` unter `work/abnahmen`.  
- **Qualität:** Mehr UI-/Integrationstests für Projects-Reports und ausgewählte operative Finance-Flächen, wenn Abschluss definiert ist.

### 10.4 Liste „bewusst später / optional“

- Push-Provider (nicht Kern laut Kontext).  
- Volle E2E-Regression.  
- IA-Konsolidierungen laut separater Doku.

### 10.5 Verbotene Shortcuts (JSON) — eingehalten

Finance-Steering **nicht** als Ersatz für gesamtes Finance gewertet; Projects **nicht** nur am Rand; offene Integrationen **nicht** als fertig deklariert.

---

## Anhang: Deep Checks (JSON `specific_deep_checks`) — Kurzantworten mit Evidence

| Check | Ergebnis |
|-------|----------|
| Projektbezogene Darstellung aufgelaufener/geplanter Stunden | **Umgesetzt** in `ProjectHoursForecastCommercialsCard` + Daten aus `loadProjectHoursForecastCommercialsSnapshot`; **sichtbar** auf `commercials/page.tsx`; **Recht** `requireProjectsRead`. |
| Forecast vs. Ist-Stunden lose vs. verbunden | **Verbunden über `projectId`** und gemeinsame Commercials-Seite; separate Read-Models — **kein** behaupteter automatisierter Soll/Ist-Abgleich in einer einzigen Query ohne weitere Spec. |
| Kanonische Projektidentifikatoren | **projectId** in Routen und Loadern; keine alternative ID in den geprüften Read-Models erkannt. |
| Exporte/PDF/Viewer | **Finance:** viele `route.ts`; **Projects:** CSV/Excel-Routen unter `[projectId]` — **punktuell**, kein Gesamt-PDF-Viewer-Audit. |
| Module implementiert aber nicht „fertig“ | **Reports** unter Projects und Teile **Documents** ohne Finance-Steering-Testtiefe. |
| Steering nahezu fertig, andere Bereiche hinterher | **Bestätigt** relativ zu Testdichte und Doku — **kein** Widerspruch zur Ist-Lage. |

---

*Ende des Hauptaudits (MPA-01).*
