# COMPANY_VENDOR_PAYMENTS_GOVERNANCE_APPROVALS_COMPLETION

**Spec:** company_vendor_payments_governance_approval_hardening_v1  
**Stand:** Umsetzung VPGH-01 bis VPGH-11

## Zielbild

Technische Vier-Augen-Freigaben für SEPA-Exports, revisionssichere Sign-offs, Approval-Policies und Rollentrennung. Governance vor externer Bank-Produktivschaltung abgesichert.

## Umgesetzte Blöcke

| Block | Titel | Status |
|-------|-------|--------|
| VPGH-01 | Governance-Policy-Modell | ✓ |
| VPGH-02 | Persistentes Approval-Datenmodell | ✓ |
| VPGH-03 | Vier-Augen-Regel technisch | ✓ |
| VPGH-04 | Server-Actions/Service Governance | ✓ |
| VPGH-05 | Run-Detailseite Governance-Panel | ✓ |
| VPGH-06 | Tenant-weites Governance-Reporting | ✓ |
| VPGH-07 | Readiness-/Guardrail-Integration | ✓ |
| VPGH-08 | Audit-Skript verschärft | ✓ |
| VPGH-09 | Tests | ✓ |
| VPGH-10 | Dokumentation | ✓ |
| VPGH-11 | Abschlussprüfung | ✓ |

## Abschlussprüfung (VPGH-11)

- **npm run audit:company-banking:** ✓ bestanden (alle VPGH-Checks grün)
- **npm run test:** ✓ bestanden (1680 Tests)
- **npm run build:** ✓ bestanden

## Geänderte/Neue Dateien

- `src/lib/company/vendor-payment-governance.ts` (neu)
- `src/lib/company/vendor-payment-governance-service.ts` (neu)
- `supabase/migrations/20260408120000_vendor_payment_governance_approvals.sql`
- `src/lib/company/vendor-payment-run-export.ts` (approveExport mit actorContext)
- `src/lib/company/vendor-payment-run-reporting.ts` (governanceInfo, governanceStatus-Filter)
- `src/lib/company/vendor-payment-governance-service.ts` (getGovernanceStatusForRuns, getVendorPaymentGovernanceAggregates)
- `src/lib/company/company-bank-usage.ts` (vendorPaymentRunsWithGovernancePending)
- `src/lib/company/company-bank-guards.ts` (evaluateGovernancePendingRunsBlockAccountChange)
- `src/lib/company/company-bank-account-types.ts` (vendorPaymentRunsWithGovernancePending Bucket)
- `src/components/company/VendorPaymentRunGovernancePanel.tsx` (neu)
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/page.tsx`
- `src/app/(main)/dashboard/finance/finance-core-vendor-payment-reporting/page.tsx`
- `src/app/(main)/company/banking/actions.ts`
- `scripts/audit/company-banking-dependency-grep.mjs` (VPGH-Block, VPGH-09 Test-Check)
- `src/lib/company/__tests__/vendor-payment-governance.test.ts` (VPGH-09A, dedizierte Governance-Service-Tests)
- `src/lib/company/__tests__/vendor-payment-governance-reporting.test.ts` (VPGH-09B, dedizierte Governance-Reporting-Tests)
- `src/lib/company/__tests__/vendor-payment-run-guards-vpcr.test.ts` (VPGH-09C, evaluateGovernancePendingRunsBlockAccountChange)
- `src/lib/company/vendor-payment-governance-service.ts` (computeGovernanceStatusFromExportData für Testbarkeit)
- `src/lib/company/vendor-payment-run-reporting.ts` (rowMatchesGovernanceFilter für Testbarkeit)
- `docs/company/COMPANY_VENDOR_PAYMENTS_GOVERNANCE_APPROVALS.md` (neu)
- i18n: `company.vendorPaymentGovernance.*`

## Governance-Policy-Regeln

- SEPA Export: Dual-Approval (first + second), zweiter Approver muss andere Person sein.
- Submission: Single-Approval nach Release.
- Rollen: admin, gf, finance_manage für Approval/Release; finance_write, office für Submission.
- Finalisierte Runs blockieren Kontoänderungen nicht mehr.
- Runs mit approval_status=pending blockieren Kontoänderungen (VPGH-07).

## VPGH-09 Test-Hardening (company_vendor_payments_governance_test_hardening_v1)

- **vendor-payment-governance.test.ts:** Direkte Tests für `computeGovernanceStatusFromExportData`, `isExportApprovalChainComplete` – alle Governance-Zustände (waiting_first, waiting_second, approved_not_released, released_not_submitted, approved_released, rejected, Edge Cases).
- **vendor-payment-governance-reporting.test.ts:** Direkte Tests für `rowMatchesGovernanceFilter` – alle Filter (waiting_first_approval, waiting_second_approval, approved_not_released, released_not_submitted, governance_blocked, approval_gap, requires_dual_approval), null/undefined-sicher.
- **vendor-payment-run-guards-vpcr.test.ts:** evaluateGovernancePendingRunsBlockAccountChange – count > 0 blockiert, count 0 kein Blocker, Reason-Code strikt.
- **Keine neue Fachlogik:** Nur Extraktion testbarer reiner Helper (computeGovernanceStatusFromExportData, rowMatchesGovernanceFilter).

## Bekannte WARNINGs

- (keine – VPGH-09 abgeschlossen)
