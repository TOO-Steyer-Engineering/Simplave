# Finance + Projects — 03b Remaining Gaps — Kurzsummary

## changed_files

- `src/lib/routes.ts` — `vendorPaymentRunsAlias`, `vendorPaymentRunAlias`
- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts` — `requireAnyPermissionOr403`
- `src/lib/finance/finance-projects-reports-exports-smoke-deepening-scope.ts` — Einträge RPT-03A-04/05 auf `passed` (Abgleich nach 03b)
- `src/lib/finance/__tests__/finance-projects-reports-exports-smoke-deepening.test.ts` — Alias- und PDF-Permission-Assertions
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_MATRIX.md` — Zeilen RPT-03A-04/05 aktualisiert

## new_files

- `src/app/(main)/dashboard/finance/vendor-payment-runs/page.tsx`
- `src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/page.tsx`
- `src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.json/route.ts`
- `src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.xml/route.ts`
- `src/lib/finance/finance-projects-reports-exports-remaining-gaps-closure-scope.ts`
- `src/lib/finance/__tests__/finance-projects-reports-exports-remaining-gaps-closure.test.ts`
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_CLOSURE.md`
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_SUMMARY.md` (diese Datei)

## closed_now

- RPT-03B-01 — Vendor-Pfad-Alias (308 + `Routes`-Konstanten)
- RPT-03B-02 — PDF-Permission-Parität (`requireAnyPermissionOr403`)
- RPT-03B-03 — Smoke-naher Nachweis (Vitest-Handler für 308 + `Location`)

## partial_items

- keine (alle drei Restpunkte mit `result: passed` in der 03b-Matrix; RPT-03B-03 mit dokumentierter `limitation` zu Live-Download)

## failed_items

- keine

## remaining_later_items

- Optional: CI/browser-Smoke mit echter Session gegen `SMOKE_BASE_URL` für binären PDF-/JSON-Download

---

## final_decision_requirements.must_answer

1. **Welche 03a-Restpunkte wurden jetzt wirklich geschlossen?**  
   Vendor-Pfadbenennung (Alias), PDF-Permission-Gate, zusätzlicher smoke-naher Header-/Redirect-Nachweis.

2. **Welche echten Repo-Änderungen oder runtime-nahen Nachweise wurden erzielt?**  
   Neue Alias-Routen, PDF-Gate, Vitest-Datei mit ausgeführten Handler-Aufrufen; Aktualisierung 03a-Registry/Matrix/Test.

3. **Welche Restpunkte bleiben nur wegen Umgebungs- oder Scope-Grenzen offen?**  
   Authentifizierter Live-Download gegen gestartete App (kein Muss innerhalb 03b-JSON, aber ehrlich benannt).

4. **Ist Closure 03 nach 03b jetzt done, done_with_limitations oder weiterhin mostly_done?**  
   **`done_with_limitations`** (siehe Hauptdokument Abschnitt 8).

---

## must_include_lists (Konsistenzcheck)

- `changed_files` — siehe oben  
- `new_files` — siehe oben  
- `closed_now` — siehe oben  
- `partial_items` — siehe oben  
- `failed_items` — siehe oben  
- `remaining_later_items` — siehe oben  

## Einordnung 03 nach 03b

Schärfer als nach 03a: **Pfad-Alias**, **PDF-Parität**, **ausgeführter Redirect-Smoke** im Repo — verbleibende Fläche fast ausschließlich **Live-Umgebung / Session-Download**.
