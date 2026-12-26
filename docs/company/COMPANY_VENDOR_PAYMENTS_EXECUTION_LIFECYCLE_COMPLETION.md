# Company Vendor Payments Execution Lifecycle – Completion

Stand: Nach Umsetzung von VPEL-01 bis VPEL-09 gemäß `company_vendor_payments_execution_lifecycle_v1.json` und Follow-up `company_vendor_payments_execution_lifecycle_followup_v1.json`.

## Ziel

Internes Execution-Tracking für Vendor Payment Runs nach Erstellung des Export-Artefakts: Submission, pro-Item-Execution-Status, unveränderbarer Run-Zustand nach Submit, strenge Guards, Usage-Traceability, Audit und Tests. **Keine echte Bank-Übermittlung** – alles bleibt systemisch.

## Umgesetzte Blöcke

| Block | Inhalt |
|-------|--------|
| VPEL-01 | Data Model: `submitted_at`, `submitted_by`, `execution_status`, `execution_reference`, `execution_note`, `locked_at` auf Runs; `execution_status`, `executed_at`, `execution_reference`, `failure_reason`, `reversed_at`, `reversal_reason` auf Items |
| VPEL-02 | Lifecycle Service: `vendor-payment-run-execution-lifecycle.ts`, Guards, `deriveVendorPaymentRunExecutionSummary`, Error-Keys |
| VPEL-03 | Server Actions: Submit, Mark Item Executed/Failed, Mark Run Executed, Reverse |
| VPEL-04 | UI: Execution Panel, Submit/Mark Executed/Failed/Reverse Buttons, Execution-Status-Spalte, Lock-Hinweis |
| VPEL-05 | Capability/Readiness: `checkBankAccountAllowedForVendorPaymentRun` bei allen Execution-Actions, `vendorPaymentExecution` Readiness-Bucket, `vendorPaymentRunsExecutionTracked` Usage-Bucket |
| VPEL-06 | Audit: `company-banking-dependency-grep.mjs` VPEL-Abschnitt, `COMPANY_BANKING_DEPENDENCY_AUDIT.md` Abschnitt S |
| VPEL-07 | Tests: `vendor-payment-run-execution-lifecycle.test.ts` – Submit Guard, Execution Lock, failure/reversal reason, Status-Aggregation, prepared_only |
| VPEL-08 | Dokumentation: `COMPANY_BANKING_ARCHITECTURE.md` VPEL-Abschnitt, dieses Completion-Dokument |
| VPEL-09 | Finale Prüfung: audit, test, build |

## Dateiliste

| Pfad | Art |
|------|-----|
| `supabase/migrations/20260402120000_vendor_payment_run_execution_lifecycle.sql` | Migration |
| `src/lib/company/vendor-payment-run-types.ts` | Typen |
| `src/lib/company/vendor-payment-run-execution-lifecycle.ts` | Lifecycle-Logik |
| `src/lib/company/vendor-payment-run-service.ts` | Service + Execution-Actions |
| `src/lib/company/company-bank-readiness.ts` | vendorPaymentExecution |
| `src/lib/company/company-bank-usage.ts` | vendorPaymentRunsExecutionTracked |
| `src/lib/company/company-bank-account-types.ts` | Bucket-Typ |
| `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/actions.ts` | Server Actions |
| `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx` | UI |
| `src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/page.tsx` | Page |
| `scripts/audit/company-banking-dependency-grep.mjs` | Audit |
| `docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md` | Audit-Dokument |
| `docs/company/COMPANY_BANKING_ARCHITECTURE.md` | Architektur |
| `src/lib/company/__tests__/vendor-payment-run-execution-lifecycle.test.ts` | Tests |

## Bewusste Grenzen / WARNINGS

| # | Thema | Status |
|---|-------|--------|
| W1 | Kein echter SEPA-XML- oder Bank-Dateiversand | **WARNING** – Nur interner JSON-Export; prepared_only |
| W2 | Export-Profil `internal_json_v1` – produktiv; SEPA pain.001 nur syntaktisch vorbereitet | **WARNING** – Kein Bank-Upload |
| W3 | Readiness `vendorPaymentExecution` zeigt bei prepared_only WARNING | **OK** – Nie als fully-ready |

## Prüfergebnisse (VPEL-09)

| Prüfung | Befehl | Ergebnis |
|---------|--------|----------|
| Audit | `npm run audit:company-banking` | **OK** |
| Tests | `npm run test` | **OK** (1585 Tests) |
| Build | `npm run build` | **OK** |

## Offene Punkte (falls vorhanden)

Keine undokumentierten offenen Pflichtpunkte. Bewusste WARNINGS siehe oben.
