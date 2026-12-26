# Finance + Projects — Reports/Exports Smoke Deepening (03a) — Matrix

Spalten gemäß `finance_projects_postclosure_03a_reports_exports_smoke_deepening.json` (`required_matrix_columns`).

| path_group | route_or_surface | entry_point_status | execution_mode | result | blocker | fix_applied | evidence | next_action | notes |
|------------|------------------|--------------------|----------------|--------|---------|-------------|----------|-------------|-------|
| RPT-03A-01 | /dashboard/finance/invoices/export.csv | list_toolbar_links | vitest_static_route_guard + UI CTA | passed | — | FinanceInvoicesClient: Export-Panel + i18n | `export.csv/route.ts`, `FinanceInvoicesClient.tsx` | — | — |
| RPT-03A-01 | /dashboard/finance/invoices/export-excel.csv | list_toolbar_links | vitest_static_route_guard + UI CTA | passed | — | wie oben | `export-excel.csv/route.ts` | — | — |
| RPT-03A-01 | /dashboard/finance/invoices/items-export.csv | list_toolbar_links | vitest_static_route_guard + UI CTA | passed | — | wie oben | `items-export.csv/route.ts` | — | — |
| RPT-03A-01 | /dashboard/finance/invoices/items-export-excel.csv | list_toolbar_links | vitest_static_route_guard + UI CTA | passed | — | wie oben | `items-export-excel.csv/route.ts` | — | — |
| RPT-03A-02 | /dashboard/finance/customers/export.csv | list_exports_panel | vitest_static_route_guard + UI CTA | passed | — | FinanceCustomersClient + i18n (8 Locales) | `customers/export.csv/route.ts`, `FinanceCustomersClient.tsx` | — | — |
| RPT-03A-02 | /dashboard/finance/customers/export-excel.csv | list_exports_panel | vitest_static_route_guard + UI CTA | passed | — | wie oben | `customers/export-excel.csv/route.ts` | — | — |
| RPT-03A-03 | /dashboard/projects/reports/status | nav_reports_hub | vitest_static_page_guard | passed | — | — | `reports/status/page.tsx` (`requireProjectsRead`) | — | — |
| RPT-03A-03 | /dashboard/projects/reports/milestones | nav_reports_hub | vitest_static_page_guard | passed | — | — | `reports/milestones/page.tsx` | — | — |
| RPT-03A-03 | /dashboard/projects/reports/budget-vs-ist | nav_reports_hub | vitest_static_page_guard | passed | — | `requireProjectsRead` + Login-Redirect ergänzt | `reports/budget-vs-ist/page.tsx` | — | Vorher ohne Server-Guard |
| RPT-03A-03 | /dashboard/projects/reports/kpi-cockpit | nav_reports_hub | vitest_static_layout_guard | passed | — | — | `kpi-cockpit/layout.tsx` (`requireProjectsPlus`) | — | Client-Page „coming soon“ |
| RPT-03A-03 | /dashboard/projects/reports/heatmaps | nav_reports_hub | vitest_static_layout_guard | passed | — | — | `heatmaps/layout.tsx` | — | Client-Page |
| RPT-03A-03 | /dashboard/projects/reports/snapshots | nav_reports_hub | vitest_static_layout_guard | passed | — | — | `snapshots/layout.tsx` | — | Client-Page |
| RPT-03A-04 | /dashboard/finance/vendor-payment-runs/[runId]/export.json | alias_route_308 + detail_client | vitest + 03b-Alias-Route | passed | — | Post-03b: `vendor-payment-runs/.../export.json/route.ts` → 308 auf finance-core | Alias-`route.ts`, finance-core-`route.ts`, `VendorPaymentRunDetailClient.tsx` | — | Nachgetragen in Post-Closure 03b |
| RPT-03A-04 | /dashboard/finance/vendor-payment-runs/[runId]/export.xml | alias_route_308 + detail_client | vitest + 03b-Alias-Route | passed | — | Post-03b: `vendor-payment-runs/.../export.xml/route.ts` → 308 | wie oben (export.xml) | — | — |
| RPT-03A-05 | /dashboard/finance/invoices/[invoiceId]/export.pdf | invoice_detail_header_link | vitest + UI + 03b-Permission | passed | — | Post-03b: `requireAnyPermissionOr403` in `export.pdf/route.ts` | `export.pdf/route.ts`, Detail-`page.tsx` | — | Parität zu CSV-Exporten |
