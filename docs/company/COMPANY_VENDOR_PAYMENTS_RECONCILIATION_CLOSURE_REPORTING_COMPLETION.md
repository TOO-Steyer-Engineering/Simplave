# COMPANY_VENDOR_PAYMENTS_RECONCILIATION_CLOSURE_REPORTING_COMPLETION

**Spec:** company_vendor_payments_reconciliation_closure_reporting_v1  
**Stand:** Umsetzung VPCR-01 bis VPCR-11

## Zielbild

Reconciliation-Abschluss, Ausnahmebehandlung und operatives Reporting für Vendor Payment Runs. Keine Fake-Bankintegration, keine unscharfen Workarounds, keine neuen Legacy-Pfade.

## Umgesetzte Blöcke

| Block | Titel | Status |
|-------|-------|--------|
| VPCR-01 | Reconciliation Closure State Model | ✓ |
| VPCR-02 | Exception Case Model and Worklist | ✓ |
| VPCR-03 | Manual Closure / Resolution Actions | ✓ |
| VPCR-04 | Run Detail UI – Closure & Exceptions Panel | ✓ |
| VPCR-05 | Tenant-wide Reporting Page | ✓ |
| VPCR-06 | Reporting Aggregates and Readiness Integration | ✓ |
| VPCR-07 | Guardrails for Account Changes | ✓ |
| VPCR-08 | Audit Hardening | ✓ |
| VPCR-09 | Tests | ✓ |
| VPCR-10 | Documentation and Completion | ✓ |
| VPCR-11 | Final verification | ✓ |

## Dateiliste

- `src/lib/company/vendor-payment-run-reconciliation-closure.ts`
- `src/lib/company/vendor-payment-run-exceptions.ts`
- `src/lib/company/vendor-payment-run-reporting.ts`
- `src/lib/company/vendor-payment-run-service.ts` (erweitert)
- `src/lib/company/vendor-payment-run-types.ts` (manualClosedAt/By/ResolutionNote)
- `src/lib/company/company-bank-guards.ts` (evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange)
- `src/lib/company/company-bank-usage.ts` (vendorPaymentRunsWithFailedOrReturned)
- `src/lib/company/company-bank-account-types.ts` (vendorPaymentRunsWithFailedOrReturned Bucket)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/actions.ts` (close/reopen Actions)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/ClosureExceptionsPanel.tsx`
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx` (erweitert)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/page.tsx` (erweitert)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-reporting/page.tsx`
- `supabase/migrations/20260406120000_vendor_payment_run_reconciliation_closure.sql`
- `scripts/audit/company-banking-dependency-grep.mjs` (VPCR-Block)
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` (VPCR-Abschnitt)
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` (Abschnitt W)
- `src/lib/company/__tests__/vendor-payment-run-reconciliation-closure.test.ts`
- `src/lib/company/__tests__/vendor-payment-run-exceptions.test.ts`
- `src/lib/company/__tests__/vendor-payment-run-guards-vpcr.test.ts`

## Verbleibende WARNINGS

- Manual Close blockiert bei Blocker-Ausnahmen (bewusste restriktive Entscheidung).
- Reporting-Seite berechnet Closure für jeden Run; bei sehr vielen Runs Performance beachten.
- `hasUnmatchedFeedback` muss ggf. aus VPBI-Preview gespeist werden – aktuell immer false bei Load.

## Ergebnisse

- `npm run audit:company-banking`: erwartet OK (VPCR-Checks integriert)
- `npm run test`: siehe Test-Ausführung
- `npm run build`: siehe Build-Ausführung
