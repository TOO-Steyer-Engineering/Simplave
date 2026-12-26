# Finance + Projects — Post-Closure 11a — Cross-Module Rights Deepening Matrix

**Quelle:** `finance_projects_postclosure_11a_cross_module_rights_deepening.json`.  
**Spalten:** exakt `required_matrix_columns` (`surface_group`, `surface_name`, `route_or_path`, `entry_point`, `guard_or_permission`, `data_or_policy_context`, `result`, `gap_found`, `fix_applied`, `evidence`, `next_action`, `notes`).

| surface_group | surface_name | route_or_path | entry_point | guard_or_permission | data_or_policy_context | result | gap_found | fix_applied | evidence | next_action | notes |
|---------------|--------------|---------------|-------------|----------------------|-------------------------|--------|-----------|-------------|----------|-------------|-------|
| XRM-11A-01 | Finance Rechnungsliste | /dashboard/finance/invoices | Nav / Deep-Link | requireFinanceRead | finance_invoices; Exporte GET requireAnyPermissionOr403 | passed | — | — | invoices/page.tsx; FinanceInvoicesClient | — | Export-Panel 03a |
| XRM-11A-01 | Finance Kundenliste | /dashboard/finance/customers | Partners-Hub | requireFinanceRead | finance_customers; CSV/Excel | passed | — | — | customers/page.tsx; FinanceCustomersClient | — | — |
| XRM-11A-01 | Finance AP Liste | /dashboard/finance/finance-core-accounts-payable | Control / Nav | requireFinanceRead | AP-Services / KPIs | passed | — | — | finance-core-accounts-payable/page.tsx | — | Über Closure-11-Kern erweitert |
| XRM-11A-01 | Finance Vendor Payment Runs | /dashboard/finance/finance-core-vendor-payment-runs | Control / Nav | requireFinanceRead | vendor_payment_runs | passed | — | — | finance-core-vendor-payment-runs/page.tsx | — | Export-Routen separat |
| XRM-11A-01 | Receivables Analytics Alias | /dashboard/finance/receivables-analytics | JSON-XRM-Pfad | redirect (kein eigenes Permission-RPC) | Ziel: requireFinanceRead + requireAddonAccess finance_plus | passed | Kurzpfad ≠ kanonische URL | receivables-analytics/page.tsx redirect + Query | receivables-analytics/page.tsx; finance-plus-receivables-analytics/page.tsx | — | 11a Repo-Fix |
| XRM-11A-01 | Receivables Analytics kanonisch | /dashboard/finance/finance-plus-receivables-analytics | Nav Plus | requireFinanceRead; requireAddonAccess("finance_plus") | Open-Items / Plus-Analytics | partial | — | — | finance-plus-receivables-analytics/page.tsx | Ohne Addon: erwartetes Gate | Zusätzliche Schicht zu finance.read |
| XRM-11A-02 | Projects Reports Hub | /dashboard/projects/reports | Projects Nav | requireProjectsRead | hasProjectsPlus für Plus-Kacheln | passed | — | — | reports/page.tsx; ReportsClient | — | — |
| XRM-11A-02 | Report Status | /dashboard/projects/reports/status | Hub | requireProjectsRead | project_status_updates | passed | — | — | reports/status/page.tsx | — | — |
| XRM-11A-02 | Report Meilensteine | /dashboard/projects/reports/milestones | Hub | requireProjectsRead | Meilenstein-Daten | passed | — | — | reports/milestones/page.tsx | — | — |
| XRM-11A-02 | Report Budget vs. Ist | /dashboard/projects/reports/budget-vs-ist | Hub | requireProjectsRead | CTA → Finance BvA | passed | — | — | reports/budget-vs-ist/page.tsx | — | Finance-Ziel: requireFinanceRead |
| XRM-11A-02 | KPI Cockpit Plus | /dashboard/projects/reports/kpi-cockpit | Hub | requireProjectsPlus (layout) | Platzhalter-Page | passed | — | — | kpi-cockpit/layout.tsx | — | ≠ requireProjectsRead auf Page |
| XRM-11A-02 | Heatmaps Plus | /dashboard/projects/reports/heatmaps | Hub | requireProjectsPlus (layout) | Platzhalter | passed | — | — | heatmaps/layout.tsx | — | — |
| XRM-11A-02 | Snapshots Plus | /dashboard/projects/reports/snapshots | Hub | requireProjectsPlus (layout) | Platzhalter | passed | — | — | snapshots/layout.tsx | — | — |
| XRM-11A-03 | Journey Commercials → BvA | /dashboard/projects/[projectId]/commercials → finance/budget-vs-actual | Callout-Link | Quelle requireProjectsRead; Ziel requireFinanceRead | projectId encodiert | passed | — | — | commercials/page.tsx | — | Cross-Modul zweistufig |
| XRM-11A-03 | Journey Documents → Registry | /dashboard/finance/documents → document-registry | Kachel | requireFinanceRead auf Hub und Ziel | Routes.finance.documentRegistry | passed | — | — | documents/page.tsx; document-registry/page.tsx | — | — |
| XRM-11A-03 | Journey Partners → Kunden/Vendoren | /dashboard/finance/partners | Kacheln | requireFinanceRead | Routes.finance.customers / vendors | passed | — | — | partners/page.tsx | — | Callout zu Erwartung |
| XRM-11A-03 | Journey Rechnungen → Exporte | invoices + detail + export.* | Panel / PDF-Link | Page requireFinanceRead; Exporte requireAnyPermissionOr403 | Konsistente Finance-Keys | passed | — | — | FinanceInvoicesClient; invoices/[invoiceId]/page.tsx; export-Routen | — | PDF-Gate 03b |
