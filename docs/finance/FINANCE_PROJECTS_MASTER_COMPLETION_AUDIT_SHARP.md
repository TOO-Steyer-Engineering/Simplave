# Finance + Projects — Master Completion Audit **Sharp v2**

**Audit-ID:** `easy_erp_finance_projects_master_completion_audit_sharp_v2`  
**Quelle:** `finance_projects_master_completion_audit_sharp_v2.json`  
**Modus:** **Audit only** — keine produktiven Codeänderungen, keine Migrationen, keine Bereinigungen (Deliverable **MSA-04** ist reine Registry-Datei).  
**Stand:** 2026-04-13, Repo `Easy_ERP`

**Artefakte:**  
- `FINANCE_PROJECTS_MASTER_MODULE_TRAFFIC_LIGHT_MATRIX.md` (MSA-02)  
- `FINANCE_PROJECTS_MASTER_KILL_LIST.md` (MSA-03)  
- `src/lib/finance/finance-projects-master-audit-sharp-scope.ts` (MSA-04)  
- `FINANCE_PROJECTS_MASTER_CLOSURE_REQUIREMENTS.md` (MSA-05)  
- Vorgänger: `FINANCE_PROJECTS_MASTER_COMPLETION_AUDIT.md` (v1)

---

## 1. Executive Summary

Unter den **verschärften Ampel-Regeln** (kein **Grün** ohne belastbare **rechte_rls** und ohne schwere Integrations-/Go-Live-Lücken) erreicht **keines der 13 Modul-Buckets** die Gesamt-Ampel **grün**. Die Matrix zeigt **12× gelb**, **1× grau** (Push).

**Finance Steering** bleibt der **stärkste** Teilbereich: **fachlich, UI, Datenquelle, Grafik/KPI, Tests** sind im Repo **überwiegend grün** — scheitern tut die **Gesamt-Ampel** an **RLS-Nachweis** (nicht geführt) und **Go-Live Delivery** (remote/ops-offen, dokumentiert in Go-Live-Dokus).

**Operatives Finance** und **Projects** sind **flächig vorhanden und geroutet**, aber mit **geringerer** Test-/Smoke-Dichte pro Route als Steering und mit **gleichem RLS-Verifikationsdefizit**.

**Kill-List:** u. a. **`page 2.tsx`** unter Abnahmen (Duplikat, kein Route-Entry), **Abnahmen-Seite** nur `comingSoon`, **Partners-Stub**, **Reports ohne Nachweis**, **RLS-Matrix** und **Ops-Gap Delivery** als **repair_before_close**.

**Prozentband „ehrlich abgeschlossen“ (Sharp):** ca. **58–68 %** — **niedriger** als v1 (72–82 %), weil v2 **Strenge** auf Sicherheitsnachweis und Go-Live trennt und **kein Grün** ohne diese erlaubt.

---

## 2. Audit-Grenzen und Bewertungslogik

| Regel | Anwendung |
|-------|-----------|
| Ampel **gruen** | Nur wenn **fachlich + ui_route + datenquelle + rechte_rls** belastbar **positiv** und keine schwere Schnittstellen-/Go-Live-Lücke. |
| **rechte_rls** | In diesem Audit **nicht** zeilenweise gegen SQL geprüft → für alle DB-Surfaces **mindestens gelb**. |
| **go_live** | Nur aus Repo + Doku; keine Produktions-Cron/Secret-Logs → Delivery **gelb**. |
| **Docs allein** | Reichen **nicht** für Grün ohne Integration im Code. |
| **Konservativismus** | Fehlender Nachweis = **gelb** oder **rot** (Kill), nicht Grün. |

---

## 3. Vollständige Modul-Landkarte

Die **13 JSON-Buckets** sind in `FINANCE_PROJECTS_SHARP_AUDIT_MODULES` (MSA-04) mit **Pflicht-Ampel** und Evidence-Pfaden abgebildet. Ergänzend: v1-Registry `finance-projects-master-completion-audit-scope.ts`, Routen-Inventar `FINANCE_PROJECTS_ROUTE_PAGE_INVENTORY_AUDIT.md`.

**Messzahlen (wie v1, nachweisbar):** Finance `page.tsx` **82**, Projects **55**, Finance-Lib-Tests **85**, Projects-Lib-Tests **17**, Finance-Steering-UI-Tests **8**, SQL-Migrationen **318**.

---

## 4. Abschluss-Ampel pro Modul

Siehe **MSA-02** (`FINANCE_PROJECTS_MASTER_MODULE_TRAFFIC_LIGHT_MATRIX.md`) — Spalten **modul … ampel … evidence**.

**Kernbefund:** Sämtliche Bucket-**ampel** = **gelb** außer expliziter **Push**-Zeile **grau**.

---

## 5. Integrationshärte-Analyse

| Bruchstelle | Evidence | Bewertung |
|-------------|----------|-----------|
| **Forecast vs. Ist** | `ProjectBudgetVsActualCard`, Forecast-Seiten, `ProjectHoursForecastCommercialsCard` — **kein** zusammengeführter Single-Query-KPI | **gelb** — parallel, nicht „gebrochen“, aber **härter** für einheitliches Closing-Narrativ. |
| **Finance ↔ Projects** | `project-finance-read-model.ts`, `finance_invoice_project_approvals`, Commercials-Page | **gelb** — Read-Model konsistent auf **projectId**; vollständige organisationsweite Konsistenz nicht auditiert. |
| **Steering ↔ Betrieb** | Outbox/Digest **Code** vs. **Cron/Remote** | **gelb** — klassische Dev/Prod-Kluft. |
| **Navigation** | `FINANCE_NAV_TREE_CORE_ORDER` ↔ `FinanceSectionTree` | **stark (Teilaspekt grün)** — allein reicht nicht für Modul-Grün wegen RLS-Regel. |

---

## 6. Grafiken/KPIs/Forecast-vs-Ist/Viewer/Exports

- **Steering/Vergleich:** Kanonische Loader + Tests (`finance-steering-*`, `finance-trend-comparison-*`, …).  
- **Commercials:** `formatCurrencyRegional` in `ProjectHoursForecastCommercialsCard` / `ProjectFinanceTrackingOverview` — **Deep-Check erfüllt** für sichtbare Stunden-/monetäre Forecast-Darstellung unter `/dashboard/projects/[id]/commercials` mit `requireProjectsRead`.  
- **Forecast vs. reale Ist-Stunden:** **technisch gekoppelt über gemeinsames Projekt und gemeinsame Commercials-Seite**, fachlich **ohne** behauptete Single-Source-KPI — siehe §5.  
- **Exports/PDF:** `route.ts` unter Finance (16) und Projekt-CSV — **technisch vorhanden**; **produktiver Abschluss** nicht belegt ohne Smoke (→ Kill-List / Must-fix).  
- **Viewer/Dokumentketten:** heterogen; **kein** Gesamtnachweis.

---

## 7. Rechte/Rollen/RLS/Permissions

- **Server-Gates:** `requireProjectsRead` auf `commercials/page.tsx`; Finance-Seiten mit `finance.read` laut bestehendem Inventar-Audit.  
- **RLS:** Policies in Migrationen — **ohne Matrix keine Sharp-Grün-Freigabe**.  
- **Steering-Ops:** `finance.manage` (s. steering-ops-Pfad) für Diagnostics/Ops.

---

## 8. Workflow/Notifications/Delivery/Ops/Go-Live

- **Implementiert:** Notification-Model, Workflow-Libs, A12d Release-Readiness, External-Delivery **API**.  
- **Go-Live:** `FINANCE_STEERING_GO_LIVE_*` / `FINANCE_STEERING_RELEASE_READINESS_REMOTE.md` — **trennt** lokale Repo-Reife von Betrieb.  
- **Push:** **grau**, stub.

---

## 9. Kill-List für tote oder halbfertige Pfade

Vollständig mit Pflichtfeldern: **`FINANCE_PROJECTS_MASTER_KILL_LIST.md`**.

**Kurz:** `page 2.tsx`; Abnahmen `comingSoon`; Partners-Stub; Reports-Testlücke; RLS-Verifikationsdebt; Ops-Gap Delivery.

---

## 10. Must-fix vor ehrlichem Gesamtabschluss

Siehe **`FINANCE_PROJECTS_MASTER_CLOSURE_REQUIREMENTS.md`**: RLS-Matrix, Steering-Delivery-Betrieb, Kill-List Hochpriorität, Export/Report-Smoke-Nachweis.

---

## 11. Bewusst später / optional

Push-Provider; E2E-Gesamtregression; IA-Konsolidierung mehrerer Hubs; Partners-Seite nach Produktentscheid.

---

## 12. Endurteil mit Prozentband und Segmenttrennung

### 12.1 Prozentband

**Sharp v2:** **ca. 58–68 %** „ehrlich abgeschlossen“ im **strengen** Sinn (inkl. Nachweisplicht RLS + Go-Live).  
**Vergleich v1:** höher, weil weniger strikt bei RLS/Betrieb.

### 12.2 Segmenttrennung

| Segment | Sharp-Urteil |
|---------|--------------|
| **Finance Steering** | **Beste Ampel-Dimensionen** (fachlich/UI/Daten/Tests grün-tendenz), Gesamt-Ampel **gelb** wegen RLS + Go-Live. |
| **Übriges Finance** | **gelb** — Breite ohne gleichmäßige Test/Smoke-Tiefe. |
| **Projects** | **gelb** — Commercials/Forecast stark; Reports/Detail **dünner** nachgewiesen; **Abnahmen**-Platzhalter **rot-adjacent** auf Feature-Ebene. |
| **Gemeinsame Integration** | **gelb** — konsistente `projectId`-Read-Models, keine zweite Rechnungs-Wahrheit in geprüften Pfaden behauptet. |

### 12.3 Pflichtlisten (JSON `final_output_requirements`)

**ehrlich_gruen_abgeschlossen (Teilaspekte, nicht Modul-Gesamtampel):**

- Kanonische **Finance-Kern-Navigation** (`finance-core-nav.ts` + `FinanceSectionTree.tsx`).  
- **Outbox/Digest**-HTTP-Routen als **Codepfad**.  
- **Commercials**: Stunden-/monetärer Forecast **sichtbar** + `requireProjectsRead` + Read-Models.  

**gelb_vor_close_noetig:** sämtliche Modul-Buckets laut Matrix; Reports/Exports-Smoke; RLS-Matrix; Ops-Delivery.

**rot_blockiert_gesamtabschluss:** Im **Modulraster** kein volles **rot** — aber **Feature-Ebene**: Abnahmen nur Platzhalter **blockiert** „Workspace komplett“ für Arbeit/Abnahme **nicht** den gesamten ERP-Block; **Sicherheits-Go-Live** ohne RLS-Nachweis = **faktischer Abschluss-Blocker** für **Sharp-Grün-Gesamt**.

**grau_bewusst_spaeter:** Push-Kanal.

**kill_list_prioritaet_hoch:** `page 2.tsx`, RLS-Matrix, Steering-Delivery Ops, Abnahmen-Entscheid (s. Kill-List §Priorität).

---

## Deep Checks (JSON) — Kurzmapping

| Check | Ergebnis | Evidence |
|-------|----------|----------|
| Geplante/aufgelaufene Stunden pro Projekt sichtbar & geschützt | **Ja** (Forecast-Karte, Commercials) | `ProjectHoursForecastCommercialsCard.tsx`, `commercials/page.tsx`, `requireProjectsRead` |
| Forecast, monetär, Ist-Stunden verbunden oder parallel | **Parallel** mit gemeinsamer `projectId`-Seite | §5, §6 |
| Projektgrafiken auf kanonischer ID | **Ja** in geprüften Pfaden | `projectId` in Routen/Loadern |
| Steering vollständig integriert | **Code ja**, **Ops/Remote nein** | Go-Live-Dokus, API-Routen |
| Reports/Exports/PDF produktiv schließbar? | **Nicht belegt** | Kill-List, Must-fix |
| Größere Lücken unterhalb Steering | **Ja** — Reports, RLS-Nachweis, Platzhalter-Routen | Matrix + Kill-List |

---

*Ende Sharp v2 Hauptdokument (MSA-01).*
