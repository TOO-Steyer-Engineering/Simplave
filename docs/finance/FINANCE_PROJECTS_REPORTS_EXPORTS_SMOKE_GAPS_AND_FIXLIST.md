# Finance + Projects — Reports/Exports Smoke: Lücken und Fixliste (Closure 03/13)

**Quelle:** `finance_projects_closure_03_of_13_smoke_matrix_reports_exports.json` (SMK-03-04)

---

## Blocker (für ehrlichen „Smoke/Nutzbarkeit geschlossen“-Claim)

1. **Kein ausgeführter Smoke-Lauf** in diesem Block — nur **Repo-Nachweise** in Matrix und Registry.  
2. **Invoice-Listen-Exporte** (`/dashboard/finance/invoices/export*.csv`, items-*) ohne **nachgewiesenen UI-Einstieg** in `FinanceInvoicesClient.tsx` (Grep) — Nutzbarkeit **Deep-Link / offen**.  
3. **Kunden-Exporte** ohne in diesem Block verifizierten **Listen-Link** — `smoke_status` **nur route vorhanden** bis UI-Verknüpfung belegt ist.

---

## Required (vor Abschluss der Smoke-Dimension)

1. **HTTP-Smoke** für: Open Items CSV/Bulk, Payments CSV/Excel, AP CSV, Rechnungs-PDF, Projects-Export CSV/Excel (mit Testdaten + erwarteten HTTP-Status/Headers).  
2. **UI-Audit** für alle Finance-`route.ts`: sicherstellen, dass jeder Export einen **sichtbaren** Aufrufer hat oder in Runbook als **Deep-Link** dokumentiert ist.  
3. **Reports-Detailseiten** (budget-vs-ist, kpi, heatmaps, snapshots): je Seite **Server-Guard** und **Datenabfragen** wie bei `status`/`milestones` in Matrix **nachziehen** (teilweise noch „nur page vorhanden“).  
4. **Vendor JSON/XML**: Ops-Smoke mit gültigem `runId`.

---

## Later

1. Automatisierte Regression (Playwright) für Export-Links.  
2. Performance-/Größen-Limits für große CSVs.

---

## Listen (JSON `must_include_lists`)

### reports_exports_now_reliably_covered

- **Repo-Ebene:** alle **16** Finance-`route.ts` unter `src/app/(main)/dashboard/finance/**/route.ts` sind im Workspace vorhanden; **2** Projects-Export-Routen unter `src/app/(main)/dashboard/projects/export*.csv/route.ts`.  
- **Guards (Stichprobe nachgewiesen):** `requireAnyPermissionOr403` finance.* in `open-items/export.csv`, `payments/export.csv`, `invoices/export.csv`, `ap/export.csv`, `bulk-export`; `requireAnyPermissionOr403` projects.* in `projects/export.csv` / `export-excel.csv`.  
- **Klare UI-Einstiege:** `open-items/page.tsx`, `payments/page.tsx`, `accounts-payable/page.tsx`, `receivables-analytics/page.tsx`, `ProjectsListClient.tsx`.

### reports_exports_still_open

- Ausgeführter **Smoke** (HTTP + Inhalt).  
- **Invoice-Listen-Export** UI-Einstieg.  
- **Customers** Export UI-Einstieg.  
- **Reports Hub** ohne Server-Datenlast in `ReportsClient` (nur Links).  
- Einzelne Report-Seiten teils nur als Datei belegt, ohne vollständige Matrix-Zelle „auth_guard“.

### reports_exports_need_remote_smoke

- Alle Pfade mit **echtem Tenant**, **RLS** und **Produktionsdatenvolumen** — nur in **Remote/Staging** sinnvoll.  
- **Vendor-Run** Exporte mit produktiven Läufen.

### reports_exports_required_follow_up_actions

1. Matrix-Zeilen mit **`nur route vorhanden`** auf **`teilweise`/`nachgewiesen`** heben durch UI-/Smoke-Nachweis.  
2. **AP-Zeile** in Matrix ist bereits mit Guard ergänzt — verbleibende Report-Zeilen angleichen.  
3. **Closure 04** (Kill-List) kann auf „fehlende Export-UI“ verweisen, falls technische Altlast.

---

## Pflichtantworten (JSON `final_decision_requirements.must_answer`)

| Frage | Antwort |
|-------|---------|
| Kritische Pfade **belastbar als prüfbar** eingestuft? | **Nein** — sie sind **operationell in der Matrix** erfasst, aber **nicht** durchgeführte Smokes **belastbar abgeschlossen**. |
| Nur route/page, nicht Nutzbarkeit geprüft? | **Ja** — u. a. Invoice-CSV, Items-*, Customers-*, mehrere Reports-Zeilen. |
| Remote-Smoke nötig? | **Ja** für realistische RLS/Daten/Last. |
| Folgearbeiten? | Siehe **Required**; danach erneute Done-Bewertung. |
