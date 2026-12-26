# Finance + Projects — End-to-End Kernflüsse Smoke: Zusammenfassung (E2E-12-04)

**Quelle:** `finance_projects_closure_12_of_13_end_to_end_core_flows_smoke.json` (Deliverable E2E-12-04).

---

## 1. Ausführung

- **Befehl:** `npx vitest run src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts`
- **Ergebnis:** **7** Tests, **alle bestanden** (Registry-IDs + sechs Flow-Blöcke).

---

## 2. `final_decision_requirements.must_include_lists`

### `changed_files`

- *(keine — keine Produktcode-Anpassungen nötig)*

### `new_files`

- `src/lib/finance/finance-projects-end-to-end-core-flows-smoke-scope.ts`
- `src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts`
- `docs/finance/FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE.md`
- `docs/finance/FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE_MATRIX.md`
- `docs/finance/FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE_SUMMARY.md`

### `passed_flows`

- `SMOKE-FP-01`
- `SMOKE-FP-02`
- `SMOKE-FN-01`
- `SMOKE-FN-02`
- `SMOKE-EX-01`
- `SMOKE-CR-01`

### `partial_flows`

- *(keine)*

### `failed_flows`

- *(keine)*

### `remaining_later_items`

- Optional: **Browser-/Staging-Smoke** (z. B. Playwright oder bestehende `scripts/smoke_*`) mit echter Auth + Tenant-Daten.
- Optional: **Invoice-PDF**-Pfad gesondert belasten (war nicht Teil der „drei Exporte“-Mindestanforderung).

---

## 3. `final_decision_requirements.must_answer`

| Frage | Antwort |
|--------|---------|
| Welche Kernflüsse praktisch bestanden? | Alle **6** — siehe `passed_flows`. |
| partial / failed / not_executed? | **Keine** im dokumentierten Vitest-Lauf. |
| Welche Repo-Änderungen? | Nur **new_files** (Scope, Test, drei Markdown-Dateien). |
| Reicht Belastung für Done-Claim 13? | **Ja**, für **definierte Kernflüsse** + **automatisierten Nachweis**; UI/Tenant-Tiefe optional offen. |
