# COMPANY_VENDOR_PAYMENTS_FINALIZATION_REPORTING_OPS_COMPLETION

**Spec:** company_vendor_payments_finalization_reporting_ops_v2  
**Stand:** Umsetzung VPFO-01 bis VPFO-10

## Zielbild

Finalization-Status für Vendor Payment Runs, revisionsklare Abschlusslogik, Operations-Reporting mit Finalization und Aging, Bank-Guards mit Trennung finalisiert vs. aktiv, Usage-Buckets und Dokumentation.

## Umgesetzte Blöcke

| Block | Titel | Status |
|-------|-------|--------|
| VPFO-01 | Finalization State Model | ✓ |
| VPFO-02 | Persistente Finalization-Felder | ✓ |
| VPFO-03 | Finalize-/Reopen-Actions | ✓ |
| VPFO-04 | Run-Detailseite – Finalization Panel | ✓ |
| VPFO-05 | Operations Reporting – Finalization und Aging | ✓ |
| VPFO-06 | Bank-Guards um Finalization unterscheiden | ✓ |
| VPFO-07 | Usage/Traceability finalized vs active | ✓ |
| VPFO-08 | Audit-Härtung | ✓ |
| VPFO-09 | Tests | geplant |
| VPFO-10 | Dokumentation und Abschluss | in Arbeit |

## Geänderte Dateien

- `src/lib/company/vendor-payment-run-finalization.ts` (neu)
- `src/lib/company/vendor-payment-run-reporting.ts` (AGING_BUCKETS, finalizationStatus, agingBucket, KPIs)
- `src/lib/company/vendor-payment-run-service.ts` (finalizeVendorPaymentRun, reopenVendorPaymentRunFinalization)
- `src/lib/company/vendor-payment-run-types.ts` (finalizedAt, finalizedBy, finalizationNote)
- `src/lib/company/company-bank-guards.ts` (VPFO-06 Kommentar)
- `src/lib/company/company-bank-usage.ts` (Guards nur non-finalized; vendorPaymentRunsFinalized, vendorPaymentRunsNonFinalized)
- `src/lib/company/company-bank-account-types.ts` (neue Buckets)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/FinalizationPanel.tsx` (neu)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx`
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-reporting/page.tsx`
- `src/app/(main)/company/banking/CompanyBankingClient.tsx` (Usage finalisiert/aktiv im Tooltip)
- `supabase/migrations/20260407120000_vendor_payment_run_finalization.sql`
- `scripts/audit/company-banking-dependency-grep.mjs` (VPFO-Block)
- `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` (Abschnitt VPFO)
- i18n: `vendorPaymentRunsFinalized`, `vendorPaymentRunsNonFinalized`

## Finalization-Regeln

- **Status:** not_ready | ready_to_finalize | finalized | blocked
- **Reason-Codes:** open_execution_items, unreconciled_exceptions, closure_not_resolved, missing_submission_reference, run_cancelled_not_finalizable, run_reversed_not_finalizable
- **Finalize** nur wenn `canFinalize === true`
- **Reopen** nur bei finalisierten Runs, Note Pflicht

## Guard-Entscheidungen (VPFO-06)

- Approved/submitted-, Reconciliation-, Failed/returned-Guards nutzen ausschließlich **nicht finalisierte** Runs
- Finalisierte Runs blockieren Kontoänderungen **nicht** mehr
- Wenn nur finalisierte Runs referenzieren: Löschen/Deaktivieren blockiert nur noch bei Capability-/Export-/Artefakt-Regeln

## Aging-Buckets

- 0–2 Tage, 3–7 Tage, 8–30 Tage, >30 Tage
- Referenz: finalized_at ?? exported_at ?? submitted_at ?? updated_at

## Bekannte WARNINGs

- VPFO-09 Tests noch nicht vollständig umgesetzt
- COMPANY_BANKING_ARCHITECTURE.md VPFO-Abschnitt noch zu ergänzen
