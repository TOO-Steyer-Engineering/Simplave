# Finance / Projects — Route- und Page-Inventar-Audit

**Audit-ID:** `finance_projects_route_page_inventory_audit`  
**Version:** 1.0.0  
**Stand:** 2026-04-11  
**Modus:** Inventar, Klassifikation, Bewertung (keine Löschungen, keine Funktionsänderungen in diesem Schritt)

**Bezug:** `FINANCE_STEERING_BASIC_SPEC.md`, `FINANCE_STEERING_REPO_INTEGRITY_AUDIT.md`, `FINANCE_STEERING_SOURCE_AND_AGGREGATION_MATRIX.md`

**Hinweis Währung:** Regional-/Currency-Vertrag (`loadEffectiveRegionalSettings`, `RegionalFormattersProvider`, `formatCurrencyRegional`, …) bleibt unverändert; dieses Dokument inventarisiert nur Oberflächen und Einbindung.

---

## 1. Executive Summary

- **Finance:** Es existieren **82** `page.tsx` unter `src/app/(main)/dashboard/finance/` plus **16** `route.ts`-Handler (Export/PDF/Mailto/Bulk) und **7** relevante Settings-Pages unter `settings/modules/finance`. Die **Steuerungs-/KPI-/Vergleichsflächen** sind klar von **operativen Beleg-/Listen-Oberflächen** und **Exporten** trennbar.
- **Projects:** **55** `page.tsx` unter `dashboard/projects/` plus **3** `route.ts` (Exporte, Upload). Schwerpunkt **Projekt-Workspace** unter `[projectId]/…` (Plan, Commercials, Docs, Work, Change-Risk, Plus).
- **Single-View-Zielbild:** Die A1/A2-intendierte **eine** primäre Steuerungsfläche ist als **`/dashboard/finance/steering`** umgesetzt; parallel existieren **weitere** Analyse- und Hub-Seiten (Zentralsteuerung Phase 1, Trend/Vergleich, Phase-2-Hubs, Übersicht). Das ist **teilweise Seitenvermehrung**, größtenteils **fachlich oder foundationbedingt** dokumentiert — siehe Abschnitt 5.
- **Verlinkung:** Finanzkern-Routen sind in `Routes.finance`, `FINANCE_NAV_TREE_CORE_ORDER` / `FinanceSectionTree` und (nach Repo-Integritäts-Audit) im **Layout-`pathPrefix`** für „Vertrieb“ verankert.

---

## 2. Finance — Routeninventar (INV-01)

### 2.1 KPI-, Steuerungs-, Vergleichs- und Analyseflächen (explizit)

| Route | Datei (App Router) | Fachliche Rolle | Kategorie | Navigation | Deep-Link-only | Addon / Rolle |
|-------|-------------------|-----------------|-----------|------------|----------------|---------------|
| `/dashboard/finance/steering` | `(main)/dashboard/finance/steering/page.tsx` | Single-View: Kanon-Query, Snapshot, Haupttrend, KPI-Leiste, Module | **Single-View** | Finanzkern-Baum, `Routes.finance.steering`, Tests | nein | `finance.read` |
| `/dashboard/finance/central-steering` | `…/central-steering/page.tsx` | Modulare Phase-1-Zentralsteuerung (AR/AP/Cash-In/Out/Spesen nebeneinander) | Übersicht / Steuerung | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance/trend-comparison` | `…/trend-comparison/page.tsx` | Trend- & Vergleichs-Foundation (kein Forecast/Netto) | **Vergleich** / Analyse | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance/expected-cash-flows` | `…/expected-cash-flows/page.tsx` | Erwartete Zahlungsströme, read-only Foundation | Analyse | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance/management-layer-phase-2` | `…/management-layer-phase-2/page.tsx` | Navigations-/Priorisierungs-Hub Phase 2, keine neue KPI-Wahrheit | Übersicht / Hub | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance/snapshot-bundle` | `…/snapshot-bundle/page.tsx` | Gebündelte Snapshot-Referenz read-only | Analyse | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance/receivables-vs-liabilities-phase-2` | `…/receivables-vs-liabilities-phase-2/page.tsx` | Bestandsvergleich AR vs. AP Phase 2 | **Vergleich** | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance/cash-in-vs-cash-out-phase-2` | `…/cash-in-vs-cash-out-phase-2/page.tsx` | Asymmetrischer Cash-In vs. Cash-Out Phase 2 | **Vergleich** | Finanzkern-Baum | nein | `finance.read` |
| `/dashboard/finance` | `…/finance/page.tsx` | Finanzübersicht / Executive-KPI-Strip, eingebettete Trend-Module | **Übersicht** | Sidebar „Finanzübersicht“, `Routes.finance.root` | nein | `finance.read` |
| `/dashboard/finance/actual-families-comparison` | `…/actual-families-comparison/page.tsx` | Ist-Familien nebeneinander (FCMB1), kein gemischtes Gesamt-Ist | **Vergleich** | Vertrieb-Baum (salesPaths) | nein | `finance.read` |
| `/dashboard/finance/ap-liabilities-steering` | `…/ap-liabilities-steering/page.tsx` | AP-Verbindlichkeiten Steuerungs-/Aging-Ansicht | Steuerung / Analyse | Vertrieb-Baum | nein | `finance.read` |
| `/dashboard/finance/receivables-reporting` | `…/receivables-reporting/page.tsx` | Forderungs-Reporting mit Visuals | Analyse / Reporting | Vertrieb-Baum | nein | `finance.read` |
| `/dashboard/finance/plan-budget` | `…/plan-budget/page.tsx` | Kanonische Plan-/Budgetzeilen (FPBF1) | Planung | Sidebar + Vertrieb-Baum | nein | `finance.read` |
| `/dashboard/finance/budget-vs-actual` | `…/budget-vs-actual/page.tsx` | Budget vs. Ist (FBAS1) | **Vergleich** | Sidebar + Vertrieb-Baum | nein | `finance.read` |
| `/dashboard/finance/finance-plus-receivables-analytics` | `…/finance-plus-receivables-analytics/page.tsx` | Plus-Analytics Forderungen | Analyse | Nur wenn Plus: Tree + Layout pathPrefix | nein | Plus + `finance.read` |

### 2.2 Operative Oberflächen (Listen, Belege, Workflow) — aggregierte Klassifikation

| Muster / Route-Gruppe | Beispiel-Dateien | Fachliche Rolle | Kategorie | Nav | Deep-Link-only |
|----------------------|------------------|-----------------|-----------|-----|----------------|
| Partner-Stub | `partners/page.tsx` | Einstieg Partners | Übersicht | Vertrieb | nein |
| Kunden / Lieferanten | `customers/`, `finance-core-vendors/` | Stammdaten | Detail/Liste | Vertrieb | nein |
| Vertriebskette | `finance-core-offers|orders|invoices|…` | Angebot → Zahlung | Detail/Liste | Vertrieb | teils |
| Open Items / Zahlungen | `open-items/`, `payments/` | Arbeitspositionen | Liste / Ops | Vertrieb | nein |
| Kernbuchungen AP | `finance-core-accounts-payable/` | Verbindlichkeiten | Liste/Detail | Vertrieb | nein |
| Mahnwesen / Gutschriften / Lieferscheine / … | `finance-core-dunning/`, `credit-notes/`, … | Fachmodule | Detail/Liste | Vertrieb/Dokumente | nein |
| Dokumente / Control | `documents/`, `control/`, `document-registry/`, `finance-core-audit/` | Posteingang, Kontrolle, Audit | Ops | eigene Sidebar-Gruppe | nein |
| Mitarbeiter-Zahlungsläufe | `employee-payment-runs/`, `employee-payment-run-visibility/` | Lohn-Zahlungsläufe (FEPR) | Ops/Liste | Vertrieb | nein |
| Vendor Payment Runs | `finance-core-vendor-payment-runs/`, Reporting | Lieferantenläufe | Ops | Control/Vertrieb | nein |
| Plus allgemein | `finance-plus-tax|templates|custom-fields|outbound/` | Erweiterungen | Plus/Admin | Plus-gated | nein |

**Anzahl:** 82 Pages gesamt; obige Tabelle 2.1 nennt **15** explizit als KPI/Vergleich/Steuerung/Plan; der Rest sind **operativ, Plus oder Hub** gemäß Pfad.

### 2.3 Export-, PDF- und Sonder-Routen (`route.ts`)

| Route | Datei | Rolle | Kategorie | Deep-Link-only |
|-------|--------|-------|-----------|----------------|
| `…/invoices/[invoiceId]/export.pdf` | `export.pdf/route.ts` | PDF-Rechnung | **Export/PDF** | ja |
| `…/invoices/export.csv`, `export-excel.csv`, items-* | je `route.ts` | CSV-Exporte | **Export** | ja |
| `…/payments/export.csv`, `export-excel.csv` | `route.ts` | Export | **Export** | ja |
| `…/customers/export*.csv` | `route.ts` | Export | **Export** | ja |
| `…/open-items/export.csv`, `bulk-export` | `route.ts` | Export | **Export** | ja |
| `…/finance-core-accounts-payable/export.csv` | `route.ts` | Export | **Export** | ja |
| `…/finance-plus-receivables-analytics/export.csv` | `route.ts` | Export | **Export** | ja |
| `…/finance-core-vendor-payment-runs/[runId]/export.json|xml` | `route.ts` | technischer Export | **Export** | ja |
| `…/invoices/[invoiceId]/mailto` | `mailto/route.ts` | Mailto-Link | Deep-Link | ja |

### 2.4 Settings — Finance-Module (nicht Dashboard-Analyse)

| Route | Datei | Rolle | Kategorie |
|-------|--------|-------|-----------|
| `/settings/modules/finance/sequences` (+ new, edit) | `settings/modules/finance/sequences/...` | Nummernkreise | **Ops/Admin** |
| `/settings/modules/finance/invoicing` | `invoicing/page.tsx` | Rechnungseinstellungen | **Ops/Admin** |
| `/settings/modules/finance/payment-terms` | `payment-terms/page.tsx` | Zahlungsbedingungen | **Ops/Admin** |
| `/settings/modules/finance/sites` | `sites/page.tsx` | Standorte/Sites | **Ops/Admin** |

---

## 3. Projects — Routeninventar (INV-02)

### 3.1 Globale Projekt-Hubs (ohne `[projectId]`)

| Route | Datei | Fachliche Rolle | Kategorie | Navigation | Deep-Link-only | Plus/Rolle |
|-------|--------|-----------------|-----------|------------|----------------|------------|
| `/dashboard/projects` | `projects/page.tsx` | Projekteinstieg | **Übersicht** | Sidebar Projects | nein | ggf. Rechte |
| `/dashboard/projects/list` | `list/page.tsx` | Projektliste | Liste | Sidebar | nein | — |
| `/dashboard/projects/favorites` | `favorites/page.tsx` | Favoriten | Liste | Sidebar | nein | — |
| `/dashboard/projects/recent` | `recent/page.tsx` | Zuletzt | Liste | Sidebar | nein | — |
| `/dashboard/projects/members` | `members/page.tsx` | Mitgliedschaft global | Liste/Ops | Sidebar | nein | — |
| `/dashboard/projects/reports` | `reports/page.tsx` | Reporting-Hub | **Analyse** / Reporting | Sidebar | nein | — |
| `/dashboard/projects/reports/status` | `reports/status/page.tsx` | Status-Reporting | Analyse | Unterseite | nein | — |
| `/dashboard/projects/reports/milestones` | `reports/milestones/page.tsx` | Meilensteine | Analyse | Unterseite | nein | — |
| `/dashboard/projects/reports/budget-vs-ist` | `reports/budget-vs-ist/page.tsx` | Budget vs. Ist | **Vergleich** / KPI | Unterseite | nein | — |
| `/dashboard/projects/reports/kpi-cockpit` | `reports/kpi-cockpit/page.tsx` | KPI-Cockpit | **KPI** | Unterseite | nein | — |
| `/dashboard/projects/reports/heatmaps` | `reports/heatmaps/page.tsx` | Heatmaps | Analyse | Unterseite | nein | — |
| `/dashboard/projects/reports/snapshots` | `reports/snapshots/page.tsx` | Snapshots | Analyse | Unterseite | nein | — |
| `/dashboard/projects/portfolio` | `portfolio/page.tsx` | Portfolio-Hub | **Übersicht** | Plus/Portfolio | nein | Plus je Feature |
| `/dashboard/projects/portfolio/uebersicht` | `…/uebersicht/page.tsx` | Portfolio-Übersicht | Analyse | Unterseite | nein | Plus |
| `/dashboard/projects/portfolio/stage-gates` | `…/stage-gates/page.tsx` | Stage Gates | Ops/Analyse | Unterseite | nein | Plus |
| `/dashboard/projects/portfolio/abhaengigkeiten` | `…/abhaengigkeiten/page.tsx` | Abhängigkeiten | Analyse | Unterseite | nein | Plus |
| `/dashboard/projects/compliance` | `compliance/page.tsx` | Compliance-Hub | Ops | Sidebar | nein | Plus |
| `/dashboard/projects/compliance/a1` | `compliance/a1/page.tsx` | A1-Compliance | Ops | Unterseite | nein | Plus |
| `/dashboard/projects/compliance/visa` | `compliance/visa/page.tsx` | Visa | Ops | Unterseite | nein | Plus |
| `/dashboard/projects/compliance/assignments` | `compliance/assignments/page.tsx` | Zuweisungen | Ops | Unterseite | nein | Plus |

### 3.2 Projekt-Workspace `[projectId]/*` (Cluster)

| Cluster | Routen (Auszug) | Rolle | Kategorie | Forecast/KPI/Commercials-Bezug |
|---------|-----------------|-------|-----------|--------------------------------|
| **Übersicht** | `/dashboard/projects/[projectId]` | Projekt-Dashboard | **Übersicht** | Einstieg zu allen Bereichen |
| **Plan** | `…/plan`, `…/plan/gantt`, `meilensteine`, `scope`, `stakeholder`, **`plan/forecast`** | Planung, **Forecast-UI** | Analyse / Planung | **PLCA1 / Forecast** relevant |
| **Commercials** | `…/commercials`, `billing-triggers`, **`budget-forecast`**, `rechnungsvorschlaege`, `subcontracts` | Umsatz/Kosten/Forecast | **KPI / Commercials** | **P4/P6/P7**-nahe Flächen |
| **Work** | `…/work`, `arbeitspakete`, `aufgaben`, `abnahmen` | Durchführung | Ops | indirekt Stunden/Forecast |
| **Docs** | `…/docs`, `register`, `kategorien`, `versionen`, `pflichtdokumente`, `freigaben` | Dokumentation | Ops | — |
| **Change-Risk** | `…/change-risk`, `changes`, `risiken`, `eskalationen`, `heatmap`, `workflows` | Risiko/Änderung | Analyse/Ops | — |
| **Plus** | `…/plus`, `plus/compliance`, `plus/portfolio`, `plus/reporting` | Erweiterungen | **Plus** | ggf. Reporting-KPI |
| **Compliance (Projekt)** | `…/compliance` | Projekt-Compliance | Ops | — |
| **Reports (Projekt)** | `…/reports` | Projekt-Reports | Analyse | KPI-Bezug möglich |

**Tests (PLCA / Forecast):** Unter `src/lib/projects/__tests__/` existieren u. a. `project-cost-forecast-*`, `plca1-p4-migration-guard`, `project-pcaf-hours-p4-reporting-contract`, `pcar1-rate-per-hour-*` — decken Read-Models und Berechnungen ab, nicht jede Page einzeln.

### 3.3 Projects — Export / Upload (`route.ts`)

| Route | Datei | Rolle |
|-------|--------|-------|
| `/dashboard/projects/export.csv` | `export.csv/route.ts` | Export |
| `/dashboard/projects/export-excel.csv` | `export-excel.csv/route.ts` | Export |
| `/dashboard/projects/[projectId]/docs/upload` | `docs/upload/route.ts` | Upload-Handler |

---

## 4. Statusmatrix Verlinkung und Erreichbarkeit (INV-04)

### 4.1 Finance — Steuerungs-/Kernanalyse-Routen

| Route | `Routes.finance` | Finanzkern-Tree | Layout pathPrefix „Vertrieb“ | Tests (Stichwort) |
|-------|------------------|-----------------|------------------------------|---------------------|
| steering | ja | ja (1. Eintrag) | ja | `finance-core-nav`, Snapshot/Query |
| central-steering | ja | ja | ja | — |
| trend-comparison | ja | ja | ja | `finance-trend-comparison-*` |
| expected-cash-flows | ja | ja | ja | `finance-expected-cash-flows-*` |
| management-layer-phase-2 | ja | ja | ja | `finance-management-layer-*` |
| snapshot-bundle | ja | ja | ja | `finance-snapshot-bundle-*` |
| receivables-vs-liabilities-phase-2 | ja | ja | ja | `receivables-vs-liabilities-*` |
| cash-in-vs-cash-out-phase-2 | ja | ja | ja | `cash-in-vs-cash-out-*` |
| finance root (Übersicht) | ja | ja (Ende Kernliste) | — (eigenes Sidebar-Item) | diverse |

**Plus-Analytics:** in `Routes.finance.receivablesAnalytics`; Tree + Layout nur wenn `financePlusEnabled`.

**Legacy but reachable:** z. B. `sales/page.tsx` als Vertriebs-Hub; HR-/andere Legacy-Pfade außerhalb dieses Inventars.

**manual_review:** Einzelne Unterrouten von `documents/inbox`, `operations` — ops-nah; Einbindung über Dokumente-Gruppe, keine KPI-Doppelung zwingend.

### 4.2 Projects

| Bereich | Navigation | Deep-Link-only |
|---------|------------|----------------|
| `/dashboard/projects` + list/favorites/recent/members | Sidebar Projects | nein |
| `/dashboard/projects/reports/*` | Sidebar + Unterlinks | nein |
| `/dashboard/projects/portfolio/*` | typ. Plus-Portfolio | nein |
| `/dashboard/projects/compliance/*` | Compliance-Hub | nein |
| `/dashboard/projects/[projectId]/**` | Projekt-Dashboard + Tabs/Links | nein (Kontext Projekt) |
| Export `export.csv` | Listen/Links | ja |

---

## 5. Bewertung: Seitenvermehrung vs. Single-View (INV-03)

### 5.1 Funktionale Cluster (Finance)

| Cluster | Seiten (typ.) | Bewertung ggü. Single-View |
|---------|---------------|----------------------------|
| **A — Primäre Steuerung** | steering | **Zielkonform** (eine kanonische Single-View). |
| **B — Ergänzende Steuerungs-/Vergleichs-Foundation** | central-steering, trend-comparison, expected-cash-flows, snapshot-bundle, management-layer-phase-2, phase-2 Vergleiche, actual-families, ap-liabilities-steering, receivables-reporting | **Mehrere Oberflächen**, aber in Spec/A2 als **getrennte Rollen** (modular vs. single query, Phase-2-Hubs, keine Netto-Mischung) **gerechtfertigt**. |
| **C — Finanzübersicht** | `/dashboard/finance` | Zusätzliche Executive-Ansicht; **Überschneidung** mit Steering möglich, aber **andere IA-Ebene** (erster Sidebar-Einstieg). |
| **D — Plan/Budget** | plan-budget, budget-vs-actual | **Fachlich eigenständig** (Planungsdomäne vs. operative Steuerung). |
| **E — Operativ** | Belege, Listen, Runs | **notwendige** Trennung (Worklists, CRUD). |
| **F — Export/PDF** | route.ts | **keine** „Seitenvermehrung“ im UI-Sinne. |

### 5.2 „Wahrscheinlich zu viele separate Seiten“ vs. „fachlich gerechtfertigt“

**Konsolidierungskandidaten (für spätere IA/A5 — nicht in diesem Schritt umsetzen):**

| Kandidat | Kurzbegründung |
|----------|----------------|
| **central-steering vs. steering** | Beide adressieren Steuerung; langfristig könnte **ein** Einstieg mit Umschaltmodulen diskutiert werden — derzeit **bewusst getrennt** (modular vs. Single-View). |
| **trend-comparison vs. steering** | Überlappung Trend/Vergleich; steering bündelt Vergleichsmodi im URL-Vertrag; **Duplikatrisiko** für Nutzer — **Konsolidierung optional** unter klarer Spec. |
| **finance root vs. steering** | Zwei „Executive“-Ebenen; **Harmonisierung** von KPI-Strip und Link-Priorität denkbar. |

**Fachlich klar getrennt (kein Konsolidierungszwang):**

- Phase-2-Vergleiche (RvL, Cash), Snapshot-Bundle, Expected Cash Flows (jeweils eigene Datenverträge).
- Operative Beleg-/Listen-Seiten.
- Settings-Module.
- Plus-Analytics.

### 5.3 Projects

Viele Unterseiten pro Projekt sind für **PM/Commercials/Docs** üblich; **Forecast/Commercials** (`plan/forecast`, `commercials/budget-forecast`, Reporting) sind **eigenständige Domänen** neben tenant-weitem Finance-Steering. **Kein** Widerspruch zum Finance-Single-View, solange **keine doppelte KPI-Wahrheit** ohne Dokumentation entsteht (Quellenmatrix beachten).

---

## 6. Empfehlung und Folgeableitung (INV-05)

1. **A5 / IA-Polish:** Optional **Konvergenz-Analyse** steering ↔ trend-comparison ↔ central-steering ↔ finance root (ein Einstiegskonzept, klarere Labels, ggf. Redirect-Hinweise von „alt“ zu Single-View).
2. **Dokumentation:** Dieses Inventar bei **neuen** Finance-Dashboard-Pages aktualisieren; KPI-Vergleichsseiten explizit in Spec erwähnen.
3. **Projects:** Bei neuen **Forecast-/Commercials-Pages** Wechselwirkung mit `project-cost-forecast-read-model` und Finance-Steering-Snapshot (PCAF) in der Quellenmatrix pflegen.
4. **Keine Löschungen** ohne gesonderte Entscheidung (per Audit-Vorgabe).

---

## 7. Validierung (Acceptance)

**Ausgeführt lokal:** 2026-04-10

| Schritt | Ergebnis |
|---------|----------|
| `npx tsc --noEmit` | OK (ohne Ausgabe) |
| `npm run lint` | OK |
| `npm test -- --run src/lib/finance/__tests__/ src/lib/projects/__tests__/` | OK — **79** Testdateien, **344** Tests |
| `npm run build` | OK nach Bereinigung von `.next` |

**Hinweis Build:** Ein erster Lauf von `next build` endete mit `ENOTEMPTY: rmdir …/.next/server/app/(main)/dashboard/hr/hr-core-audit` (inkonsistenter Build-Cache). Nach `rm -rf .next` und erneutem `npm run build` war der Produktionsbuild erfolgreich (Next.js 16.1.6, u. a. 179 statische Seiten generiert). Das ist ein lokales Artefakt, kein Hinweis auf einen Fehler im Inventar oder in den Finance/Projects-Routen.

---

*Ende des Inventar-Audits.*
