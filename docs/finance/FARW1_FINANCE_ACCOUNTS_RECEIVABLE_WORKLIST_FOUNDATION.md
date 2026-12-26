# FARW1 — Finance Accounts Receivable Worklist Foundation

**Status:** Implemented (bounded operational worklist on canonical open-items truth)  
**JSON:** `FARW1_finance_accounts_receivable_worklist_foundation.json`

---

## 1. Canonical sources for the AR worklist

| Source | Role |
|--------|------|
| `public.finance_invoices` (`status = sent`) | Invoice header, `due_date`, amounts |
| `public.finance_payments` (`status = succeeded`) | Allocations to invoices for open balance |
| `listOpenItems` in `src/lib/finance/open-items-service.ts` | Single canonical loader for rows, filters, sorting |

No new canonical source family was introduced.

---

## 2. Bridge-dependent semantics (explicit)

| Topic | Behavior |
|-------|----------|
| Legacy dunning (`finance.dunning_notices` / bridge) | Optional column and filters only when `enrichOpenItemsWithLegacyDunningBridge` runs; labels state mapping limits (FDRCF1). |
| “Dunning-eligible” | Derived from canonical overdue + open amount (`deriveCanonicalDunningEligibility`), not from legacy notices. |

---

## 3. Operational buckets / filters implemented

- Existing: overdue-only, dunning-eligible, receivables status, aging bucket, priority band, min amount, search, `asOf` evaluation date, legacy-dunning-active filter.
- **FARW1 addition:** `dueSlice=due_soon` — `due_date` strictly after `evaluationDate` and on or before `evaluationDate + OPEN_ITEMS_DUE_SOON_DAYS` (7) calendar days (UTC date strings). Helpers: `dueDateInDueSoonWindow`, `addUtcDaysToIsoDate`, `OPEN_ITEMS_DUE_SOON_DAYS`.
- UI: due-window dropdown on the Open Items page, quick link “Due in next {days} days”, empty-state hint when the `due_soon` filter returns no rows.

---

## 4. Routes / pages / services touched

| Area | Change |
|------|--------|
| `src/lib/finance/open-items-service.ts` | `due_soon` slice, exported helpers and constant |
| `src/app/(main)/dashboard/finance/open-items/page.tsx` | Worklist foundation copy, due-window control, quick links (preserve `asOf`) |
| `src/lib/finance/receivables-saved-views.ts` | Comment: canonical `dueSlice` includes `due_soon` |
| `src/lib/finance/__tests__/open-items-due-slice.test.ts` | Parses and due-soon window tests |

---

## 5. Explicit limitations (no false reporting truth)

- Not a collections engine, not cross-domain AP/payroll/project forecast.
- Legacy dunning remains partially mapped; URLs to new legacy dunning do not auto-select invoice unless bridge prefill applies.
- “Due in next 7 days” is a **date-window** on `due_date` vs `asOf`, not a business-days or payment-promise model.

---

## 6. Deferred (per JSON / stop conditions)

- Full collections workflow, scoring, deep analytics, project-integrated AR execution UI.

---

## 7. Follow-through (FARW2)

Operative nächste Stufe (Sortierung, Ergebnis-Zusammenfassung, zusätzliche Schnellzugriffe) — siehe  
`docs/finance/FARW2_FINANCE_ACCOUNTS_RECEIVABLE_WORKLIST_FOLLOW_THROUGH.md`.

---

## 8. Related docs

- `docs/finance/OPEN_ITEMS_DEFINITION.md`
- `docs/finance/FDRCF1_FINANCE_DUNNING_RECEIVABLES_COHERENCE_FOUNDATION.md`
- `docs/finance/FRAA1_FINANCE_REMAINING_GAPS_AND_MATURITY_AUDIT.md`
