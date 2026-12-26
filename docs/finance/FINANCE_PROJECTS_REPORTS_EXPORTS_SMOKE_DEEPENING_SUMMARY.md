# Finance + Projects — 03a Smoke Deepening — Kurzsummary

**Hinweis (Post-Closure 03b):** Die früher unter `partial_paths` genannten Punkte (Vendor-Alias, PDF-Permission) sind mit `FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_*` geschlossen; die 03a-Matrix wurde entsprechend nachgetragen.

## changed_files

- `src/app/(main)/dashboard/finance/invoices/FinanceInvoicesClient.tsx`
- `src/app/(main)/dashboard/finance/customers/FinanceCustomersClient.tsx`
- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx`
- `src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx`
- `src/i18n/messages/en.ts`, `de.ts`, `es.ts`, `fr.ts`, `it.ts`, `nl.ts`, `pl.ts`, `ru.ts` (Export-/PDF-Strings unter `finance.customers` / `finance.invoices`)

## new_files

- `src/lib/finance/finance-projects-reports-exports-smoke-deepening-scope.ts`
- `src/lib/finance/__tests__/finance-projects-reports-exports-smoke-deepening.test.ts`
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING.md`
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_SUMMARY.md` (diese Datei)

## passed_paths

- `/dashboard/finance/invoices/export.csv`
- `/dashboard/finance/invoices/export-excel.csv`
- `/dashboard/finance/invoices/items-export.csv`
- `/dashboard/finance/invoices/items-export-excel.csv`
- `/dashboard/finance/customers/export.csv`
- `/dashboard/finance/customers/export-excel.csv`
- `/dashboard/projects/reports/status`
- `/dashboard/projects/reports/milestones`
- `/dashboard/projects/reports/budget-vs-ist`
- `/dashboard/projects/reports/kpi-cockpit` (Layout-Gate)
- `/dashboard/projects/reports/heatmaps` (Layout-Gate)
- `/dashboard/projects/reports/snapshots` (Layout-Gate)
- Produktiv: `/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.json` und `export.xml` (Guards + UI)
- `/dashboard/finance/vendor-payment-runs/[runId]/export.json` und `export.xml` (03b: 308-Alias auf finance-core)
- `/dashboard/finance/invoices/[invoiceId]/export.pdf` (03b: `requireAnyPermissionOr403` wie CSV)

## partial_paths

- (Stand nach 03b: keine — siehe Hinweis oben.)

## failed_paths

- keine

## remaining_later_items

- Betrieblicher/Remote-Smoke mit realem Tenant und Browser-Downloads (optional CI)

---

## final_decision_requirements.must_answer

1. **Welche zusätzlichen Reports-/Exportpfade wurden praktisch vertieft und bestanden?**  
   Rechnungslisten-Exporte (vier), Kundenexporte (zwei), sechs Projekt-Report-Routen (Guards), Vendor-Run-Exporte (kanonisch + 03b-Alias), Rechnungs-PDF mit UI-Einstieg und Permission-Gate (03b).

2. **Welche zusätzlichen Repo-Änderungen waren nötig?**  
   UI-Panels, PDF-Link, `requireProjectsRead` auf budget-vs-ist, i18n, Vitest, Scope-Registry, drei Doku-Dateien.

3. **Welche Pfade bleiben trotz 03a bewusst später oder nur bedingt prüfbar?**  
   Vollständiger authentifizierter Runtime-Download-Smoke ohne gebundene App (siehe 03b für Redirect-/Header-Nachweis).

4. **Ist Closure 03 nach 03a näher an „done“ und wie deutlich?**  
   **Deutlich näher** für Einstiege und statische Guard-/Link-Nachweise; **moderat** für echte End-to-End-Downloads und Permission-Homogenität bei PDF.

---

## must_include_lists (Konsistenzcheck)

- `changed_files` — siehe oben  
- `new_files` — siehe oben  
- `passed_paths` — siehe oben  
- `partial_paths` — siehe oben  
- `failed_paths` — keine  
- `remaining_later_items` — siehe oben  
