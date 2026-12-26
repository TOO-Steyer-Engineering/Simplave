# Finance + Projects — Reports/Exports Smoke-Matrix (Closure 03/13)

**Quelle:** `finance_projects_closure_03_of_13_smoke_matrix_reports_exports.json` (SMK-03-02)  
**Registry:** `src/lib/finance/finance-projects-reports-exports-smoke-scope.ts` (`FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_ROWS`)

Spalten laut JSON: `surface_name`, `area`, `route_or_path`, `surface_type`, `criticality`, `user_entry_point`, `auth_guard`, `role_or_permission_context`, `input_context`, `expected_output`, `local_evidence`, `smoke_status`, `remote_need`, `risk`, `blocking`, `next_action`, `notes`

**Legende `smoke_status`:** Kein ausgeführter Lauf in diesem Block — Bewertung = **Repo-Nachweis** (Guards, Links, Routen), keine behaupteten Laufzeitergebnisse.

---

## Finance — CSV / technisch / PDF

| surface_name | area | route_or_path | surface_type | criticality | user_entry_point | auth_guard | role_or_permission_context | input_context | expected_output | local_evidence | smoke_status | remote_need | risk | blocking | next_action | notes |
|--------------|------|---------------|----------------|-------------|------------------|------------|------------------------------|---------------|------------------|----------------|--------------|-------------|------|----------|-------------|-------|
| Open Items CSV | Finance CSV | `/dashboard/finance/open-items/export.csv` | route.ts | kritisch | Link `open-items/page.tsx` mit Query | `getUser` + `requireAnyPermissionOr403` finance.* | finance.read/write/manage | URL-Query Filter | CSV Download | `export.csv/route.ts` Zeilen 22–26 | teilweise nachgewiesen | ja (RLS+Daten) | hoch | ja | HTTP-Smoke mit Testtenant | Leerstand/Fehlerfälle prüfen |
| Open Items Bulk POST | Finance CSV | `/dashboard/finance/open-items/bulk-export` | route.ts | kritisch | `OpenItemsWorklistBulk.tsx` Download-Flow | POST + gleiche Permissions | finance.* | JSON Body IDs | CSV | `bulk-export/route.ts` | teilweise nachgewiesen | ja | hoch | ja | POST-Smoke mit gültigen IDs | Limit `OPEN_ITEMS_BULK_ID_LIMIT` |
| Payments CSV | Finance CSV | `/dashboard/finance/payments/export.csv` | route.ts | kritisch | Link `payments/page.tsx` | `getUser` + `requireAnyPermissionOr403` | finance.* | — | CSV payments_export | `export.csv/route.ts` | teilweise nachgewiesen | ja | hoch | ja | Download + Encoding prüfen | — |
| Payments Excel-CSV | Finance CSV | `/dashboard/finance/payments/export-excel.csv` | route.ts | kritisch | Link `payments/page.tsx` | wie CSV | finance.* | — | Semikolon+BOM | `export-excel.csv/route.ts` | teilweise nachgewiesen | ja | hoch | ja | Wie CSV | `finance-payments-ledger-export.ts` |
| AP CSV | Finance CSV | `…/finance-core-accounts-payable/export.csv` | route.ts | kritisch | Link `accounts-payable/page.tsx` | `getUser` + `requireAnyPermissionOr403` finance.* (Zeilen 20–23) | finance.* | exportQuery | CSV | `export.csv/route.ts`; page Link | teilweise nachgewiesen | ja | hoch | ja | HTTP-Smoke | — |
| Invoices CSV | Finance CSV | `/dashboard/finance/invoices/export.csv` | route.ts | kritisch | Kein Link in `FinanceInvoicesClient.tsx` (Grep) | `requireAnyPermissionOr403` finance.* | finance.* | — | CSV | `invoices/export.csv/route.ts` | nur route vorhanden | ja | hoch | ja | UI-Link oder dokumentierter Deep-Link | Deep-Link-Nutzung |
| Invoices Excel-CSV | Finance CSV | `…/invoices/export-excel.csv` | route.ts | kritisch | wie CSV | wie CSV | finance.* | — | CSV | `export-excel.csv/route.ts` | nur route vorhanden | ja | hoch | ja | wie CSV | — |
| Invoice Items CSV | Finance CSV | `…/invoices/items-export.csv` | route.ts | hoch | offen | Route-Datei | finance.* | Query | CSV | `items-export.csv/route.ts` | nur route vorhanden | ja | mittel | ja | Entry-Point dokumentieren | — |
| Invoice Items Excel | Finance CSV | `…/items-export-excel.csv` | route.ts | hoch | offen | Route-Datei | finance.* | Query | CSV | `items-export-excel.csv/route.ts` | nur route vorhanden | ja | mittel | ja | wie oben | — |
| Customers CSV | Finance CSV | `…/customers/export.csv` | route.ts | hoch | offen (Page nicht in diesem Lauf auf Link geprüft) | Route-Datei | finance.* | — | CSV | `customers/export.csv/route.ts` | nur route vorhanden | ja | mittel | ja | UI-Verknüpfung prüfen | — |
| Customers Excel | Finance CSV | `…/customers/export-excel.csv` | route.ts | hoch | offen | Route-Datei | finance.* | — | CSV | `export-excel.csv/route.ts` | nur route vorhanden | ja | mittel | ja | — | — |
| Receivables Plus CSV | Finance CSV | `…/finance-plus-receivables-analytics/export.csv` | route.ts | hoch | Link `finance-plus-receivables-analytics/page.tsx` | Route-Datei | finance.* + Plus | Query | CSV | `export.csv/route.ts`; page | teilweise nachgewiesen | ja | mittel | ja | Plus-Tenant-Smoke | — |
| Invoice PDF | Finance PDF | `…/invoices/[invoiceId]/export.pdf` | route.ts | kritisch | Rechnungsdetail (Deep-Link) | `getUser` 401; keine `requireFinanceRead` in Route | Session+RLS | invoiceId | PDF Binary | `export.pdf/route.ts` | teilweise nachgewiesen | ja | hoch | ja | PDF mit gültiger ID | RLS-Schutz |
| Invoice Mailto | Finance Deep-Link | `…/invoices/[invoiceId]/mailto` | route.ts | mittel | Detail/Deep | Route | Session | invoiceId | 302 mailto | `mailto/route.ts` | nur route vorhanden | ja | niedrig | nein | Optional Smoke | nicht Tabellenexport |
| Vendor Run JSON | Finance technisch | `…/vendor-payment-runs/[runId]/export.json` | route.ts | hoch | Run-Detail | Route-Datei | finance.* | runId | JSON | `export.json/route.ts` | nur route vorhanden | ja | mittel | ja | Ops-Smoke mit Run | — |
| Vendor Run XML | Finance technisch | `…/…/export.xml` | route.ts | hoch | Run-Detail | Route-Datei | finance.* | runId | XML | `export.xml/route.ts` | nur route vorhanden | ja | mittel | ja | — | — |

**Hinweis AP-Export:** In der Matrix-Zelle `auth_guard` steht „Route-Datei“ — **Pflicht-Follow-up:** `finance-core-accounts-payable/export.csv/route.ts` in Closure-Folge öffnen und Guard-Zeilen wie bei Payments dokumentieren.

---

## Projects — CSV

| surface_name | area | route_or_path | surface_type | criticality | user_entry_point | auth_guard | role_or_permission_context | input_context | expected_output | local_evidence | smoke_status | remote_need | risk | blocking | next_action | notes |
|--------------|------|---------------|----------------|-------------|------------------|------------|------------------------------|---------------|------------------|----------------|--------------|-------------|------|----------|-------------|-------|
| Projects CSV | Projects CSV | `/dashboard/projects/export.csv` | route.ts | hoch | `ProjectsListClient.tsx` href | `getUser` + `requireAnyPermissionOr403` projects.* | projects.read/write/manage | q, status, filter, dates | CSV | `projects/export.csv/route.ts` | teilweise nachgewiesen | ja | mittel | ja | GET mit Filtern | — |
| Projects Excel-CSV | Projects CSV | `/dashboard/projects/export-excel.csv` | route.ts | hoch | (Liste implizit) | wie CSV | projects.* | — | CSV | `export-excel.csv/route.ts` | teilweise nachgewiesen | ja | mittel | ja | — | Mehrere Tabellen Join |

---

## Projects — Reports (page.tsx)

| surface_name | area | route_or_path | surface_type | criticality | user_entry_point | auth_guard | role_or_permission_context | input_context | expected_output | local_evidence | smoke_status | remote_need | risk | blocking | next_action | notes |
|--------------|------|---------------|----------------|-------------|------------------|------------|------------------------------|---------------|------------------|----------------|--------------|-------------|------|----------|-------------|-------|
| Reports Hub | Projects Reports | `/dashboard/projects/reports` | page.tsx | hoch | `ReportsClient` Links | `requireProjectsRead` auf `reports/page.tsx` | projects.read | — | Nav-Karten | `reports/page.tsx`; `ReportsClient.tsx` | nur page vorhanden | ja | mittel | ja | Jede Kachel klicken | Client ohne Server-Datenladung |
| Status-Report | Projects Reports | `…/reports/status` | page.tsx | hoch | Hub-Link | `requireProjectsRead`; Server-Query `projects` + `project_status_updates` | projects.read | — | HTML Tabelle | `status/page.tsx` | teilweise nachgewiesen | ja | mittel | ja | Smoke mit mehreren Projekten | — |
| Meilensteine | Projects Reports | `…/reports/milestones` | page.tsx | mittel | Hub | `requireProjectsRead` Zeile 11 | projects.read | — | HTML | `milestones/page.tsx` | teilweise nachgewiesen | ja | mittel | ja | Smoke mit Meilenstein-Daten | — |
| Budget vs Ist | Projects Reports | `…/reports/budget-vs-ist` | page.tsx | hoch | Hub | Folgeaudit | projects.read | — | HTML | `budget-vs-ist/page.tsx` | nur page vorhanden | ja | mittel | ja | — | — |
| KPI-Cockpit | Projects Reports | `…/reports/kpi-cockpit` | page.tsx | mittel | Hub (Plus) | Plus-Gating `hasProjectsPlus` auf Hub | projects.read + Plus | — | HTML | `kpi-cockpit/page.tsx` | nur page vorhanden | ja | mittel | nein | Plus-Tenant | `nicht im Abschlussscope` wenn ohne Plus |
| Heatmaps | Projects Reports | `…/reports/heatmaps` | page.tsx | mittel | Hub (Plus) | wie KPI | projects.read + Plus | — | HTML | `heatmaps/page.tsx` | nur page vorhanden | ja | mittel | nein | — | — |
| Snapshots | Projects Reports | `…/reports/snapshots` | page.tsx | mittel | Hub (Plus) | wie KPI | projects.read + Plus | — | HTML | `snapshots/page.tsx` | nur page vorhanden | ja | mittel | nein | — | — |

---

**Zusammenfassung:** **`nachgewiesen`** (ausführbarer Smoke-Nachweis) wurde in diesem Block **nicht** erbracht — nur **Repo-/Navigationsnachweise**. Viele Exporte = **`nur route vorhanden`** oder **`teilweise nachgewiesen`** bis UI-Einstieg und Laufzeit-Smoke dokumentiert sind.
