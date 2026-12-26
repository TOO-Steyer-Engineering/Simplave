# Finance + Projects — End-to-End Kernflüsse: Smoke-Matrix (E2E-12-02)

**Quelle:** `finance_projects_closure_12_of_13_end_to_end_core_flows_smoke.json`.  
**Spalten:** exakt wie `required_matrix_columns`.  
**Ergebnis-Vokabular (`result_vocab`):** `passed`, `partial`, `failed`, `not_executed_due_to_missing_runtime_precondition`.

---

| flow_id | journey | preconditions | execution_mode | result | blocker | fix_applied | evidence | next_action | notes |
|---------|---------|-----------------|----------------|--------|---------|-------------|----------|-------------|-------|
| SMOKE-FP-01 | `/dashboard/projects` → `[id]/commercials` → BvA-Query + `budget-forecast` | Vitest; keine Live-Session | `vitest` — Routen + Source-Stichprobe `commercials/page.tsx` | passed | — | — | `finance-projects-end-to-end-core-flows-smoke.test.ts` (describe FP-01); `Routes.projects.*` | optional: UI-Session gegen Staging | Kein Browser-Automation-Stack im Repo |
| SMOKE-FP-02 | Project Work → `/dashboard/projects/[id]/work/abnahmen` | Vitest | `vitest` — `requireProjectsRead` in `abnahmen/page.tsx` | passed | — | — | gleiche Testdatei (describe FP-02) | optional: UI-Session | — |
| SMOKE-FN-01 | Finance → `/dashboard/finance/documents` → Kacheln (Inbox, Registry, Core-Dokumente) | Vitest | `vitest` — Hub-Kacheln referenzieren `Routes.finance.*` | passed | — | — | gleiche Testdatei (describe FN-01); `documents/page.tsx` | optional: HTTP GET auf Unterseiten | Detailrouten nicht per HTTP gerufen |
| SMOKE-FN-02 | Finance → `/dashboard/finance/partners` → Kunden / Lieferanten | Vitest | `vitest` — Kachel-Hrefs + `requireFinanceRead` | passed | — | — | gleiche Testdatei (describe FN-02); `partners/page.tsx` | optional: UI-Session | — |
| SMOKE-EX-01 | Open Items CSV, Payments CSV, Projects CSV | Vitest | `vitest` — `requireAnyPermissionOr403` + `auth.getUser` in drei `route.ts` | passed | — | — | gleiche Testdatei (describe EX-01); drei Export-`route.ts` | optional: `scripts/smoke_export_*` gegen Tenant | Kein Binär-Download in diesem Lauf |
| SMOKE-CR-01 | Commercials CTA → `Routes.finance.budgetVsActual?projectId=`; Ziel `budget-vs-actual` | Vitest | `vitest` — Link-Template + `requireFinanceRead` auf BvA-Page | passed | — | — | gleiche Testdatei (describe CR-01); `commercials/page.tsx`, `budget-vs-actual/page.tsx` | optional: Session mit Finance+Projects-Recht | Cross-Modul-Session nicht simuliert |

---

## Aggregat (Closure 12)

| result | Anzahl |
|--------|--------|
| passed | 6 |
| partial | 0 |
| failed | 0 |
| not_executed_due_to_missing_runtime_precondition | 0 |

*(Alle sechs `must_smoke_core_flows` im definierten **Vitest-Smoke-Vertrag** bestanden; kein Playwright-/Staging-Lauf in diesem Schritt.)*
