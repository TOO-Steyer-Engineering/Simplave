# Company Vendor Payments SEPA Production Readiness – Completion

Stand: Nach Umsetzung gemäß `company_vendor_payments_sepa_production_readiness_v1.json`.

## Ziel

Den bestehenden Vendor-Payment-Run- und Export-Flow von „intern/prepared“ auf produktionsreife, streng validierte SEPA-Credit-Transfer-Readiness anheben – **ohne Schein-Integration**. Fokus: deterministische pain.001-Erzeugung, Freigabe-/Approval-Layer, unveränderliche Export-Artefakte, Bank-Einreichungsstatus (manuell), Reconciliation-Status, Auditierbarkeit, Guardrails, Tests, Abschlussdokument.

## Umgesetzte Blöcke

| Block | Inhalt |
|-------|--------|
| VPSR-01 | SEPA export contract hardening: pain.001-Builder deterministisch, strikte Validierung (Debtor/Vendor IBAN, BIC, Name, amount>0, execution_date), SHA256, strukturierte Reason-Codes |
| VPSR-02 | Immutable export artifacts: approval_status, is_released, artifact_version auf Exports; execution_date, approval_status, bank_submission_status, submission_reference, submitted_note auf Runs |
| VPSR-03 | Approval gate: approveExport, rejectExport; pending → approved/rejected; Invalidierung bei exportrelevanten Änderungen |
| VPSR-04 | Bank submission: markVendorPaymentRunSubmittedManually nur mit approved final pain.001; submission_reference, submitted_note; **kein echter Upload** |
| VPSR-05 | Reconciliation: Verknüpfung mit VPEL execution_status; Run-Level-Aggregation |
| VPSR-06 | export.xml Route: dedizierter Download für pain.001, nur approved; revisionssichere Dateinamen |
| VPSR-07 | Capability-Guards: evaluateApprovedOrSubmittedRunsBlockAccountChange; blockiert Kontoänderungen bei approved/submitted Runs |
| VPSR-08 | Usage-Buckets: vendorPaymentRunsApprovedOrSubmitted, vendorPaymentRunExportsApproved |
| VPSR-09 | Audit: VPSR-Block in company-banking-dependency-grep.mjs |
| VPSR-10 | Tests: sepa-pain-001-builder.test.ts |
| VPSR-11 | Dokumentation: COMPANY_BANKING_ARCHITECTURE VPSR-Abschnitt, COMPANY_BANKING_DEPENDENCY_AUDIT Abschnitt T, dieses Completion-Dokument |
| VPSR-12 | Finale Prüfung: audit, test, build |

## Dateiliste

| Pfad | Art |
|------|-----|
| `supabase/migrations/20260403120000_vendor_payment_sepa_production_readiness.sql` | Migration |
| `src/lib/company/sepa-pain-001-builder.ts` | Deterministischer pain.001 XML-Builder |
| `src/lib/company/vendor-payment-run-export-readiness.ts` | SEPA-Readiness-Validierung |
| `src/lib/company/vendor-payment-run-export.ts` | SEPA-Generierung, approve/reject, getApprovedSepaExportWithXml |
| `src/lib/company/vendor-payment-run-service.ts` | markVendorPaymentRunSubmittedManually, Run-Felder |
| `src/lib/company/vendor-payment-run-types.ts` | ExportApprovalStatus, BankSubmissionStatus |
| `src/lib/company/company-bank-guards.ts` | evaluateApprovedOrSubmittedRunsBlockAccountChange |
| `src/lib/company/company-bank-usage.ts` | vendorPaymentRunsApprovedOrSubmitted, vendorPaymentRunExportsApproved |
| `src/lib/company/company-bank-account-types.ts` | Bucket-Typen |
| `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.xml/route.ts` | pain.001 Download |
| `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/actions.ts` | approveExportAction, rejectExportAction, markVendorPaymentRunSubmittedManuallyAction |
| `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx` | UI: Approve, Reject, SEPA generieren, Manuell eingereicht |
| `scripts/audit/company-banking-dependency-grep.mjs` | VPSR-Checks |
| `docs/company/COMPANY_BANKING_ARCHITECTURE.md` | VPSR-Abschnitt |
| `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` | Abschnitt T |
| `src/lib/company/__tests__/sepa-pain-001-builder.test.ts` | Tests |

## Bewusste Grenzen / WARNINGS

| # | Thema | Status |
|---|-------|--------|
| W1 | **Kein echter Bank-Upload** | **WARNING** – pain.001 wird generiert und heruntergeladen; manuelle Einreichung außerhalb des Systems |
| W2 | pain.001 nicht gegen reale Banken zertifiziert/getestet | **WARNING** |
| W3 | prepared_only bleibt WARNING | **OK** – keine operative Produktionsbehauptung |

## Prüfergebnisse (VPSR-12)

| Prüfung | Befehl | Ergebnis |
|---------|--------|----------|
| Audit | `npm run audit:company-banking` | **OK** |
| Tests | `npm run test` | **OK** (1590+ Tests) |
| Build | `npm run build` | **OK** |

## Offene Punkte

Keine undokumentierten offenen Pflichtpunkte. Bewusste WARNINGS siehe oben.
