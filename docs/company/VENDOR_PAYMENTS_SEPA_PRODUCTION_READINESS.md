# Vendor Payments SEPA Production Readiness (VPSR)

## Übersicht

VPSR erweitert die Vendor Payment Runs um eine SEPA pain.001-Produktionsreife mit Approval-Gate, manueller Bank-Einreichung und strikten Guards. **Kein echter Bank-API-Upload** – ausschließlich manuelle Einreichung.

## HARD RULES (Spezifikation)

- **KEIN** Fake-"An Bank senden"-Button
- **KEIN** realer Bank-API-Upload
- **KEIN** `any` oder unsichere Casts
- **prepared_only** bleibt WARNING – nie vollständig operativ
- **Nur manuelle Einreichung** – explizit dokumentiert

## Implementierte Tasks

### VPSR-01: SEPA Export Readiness & pain.001 Builder

- **sepa-pain-001-builder.ts**: Deterministische pain.001.001.03 XML-Erzeugung
- **vendor-payment-run-export-readiness.ts**: Strikte Validierung
  - Pflichtfelder: Debtor (name, IBAN, BIC), Vendor (name, IBAN), amount>0, execution_date, currency
  - SHA256-Checksumme für jedes Artefakt
- **vendor-payment-run-export.ts**: SEPA-Generierung mit echtem XML (kein Platzhalter mehr)

### VPSR-02: Migration

- **vendor_payment_runs**: `execution_date`, `approval_status`, `bank_submission_status`, `submission_reference`, `submitted_note`
- **vendor_payment_run_exports**: `approval_status`, `is_released`, `artifact_version`

### VPSR-03: Approval Gate

- **approval_status**: `not_required` | `pending` | `approved` | `rejected`
- Neue SEPA-Exports starten mit `pending`
- **approveExport** / **rejectExport** in vendor-payment-run-export.ts
- Bei neuer Export-Generierung: bisherige Approvals werden invalidiert (zurück auf `pending`)

### VPSR-04: Bank Submission

- **bank_submission_status**: `not_submitted` | `submitted_manually`
- **markVendorPaymentRunSubmittedManually**: Nur mit approved final pain.001
- Pflichtfeld: `submission_reference`; optional: `submitted_note`
- **Kein echter Bank-Upload** – nur Dokumentation der manuellen Einreichung

### VPSR-05: Execution Lifecycle

- Verknüpfung mit bestehendem VPEL (`execution_status`)
- Bei `markVendorPaymentRunSubmittedManually`: Run und Items werden auf `execution_status=submitted` gesetzt

### VPSR-06: export.xml Route

- **Route**: `/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.xml`
- Liefert nur **approved/final** pain.001-Artefakte
- Content-Type: `application/xml`

### VPSR-07: Tighten Guards

- **evaluateApprovedOrSubmittedRunsBlockAccountChange**: Blockiert Kontoänderungen (Update, Delete, Deactivate), wenn approved/submitted Runs existieren
- Integration in `saveCompanyBankAccount`, `setCompanyBankAccountActive`, `deleteCompanyBankAccount`

### VPSR-08: Usage Buckets

- **vendorPaymentRunsApprovedOrSubmitted**: Runs mit `approval_status=approved` oder `bank_submission_status=submitted_manually`
- **vendorPaymentRunExportsApproved**: Exports mit `approval_status=approved`

### VPSR-09: Audit Script

- VPSR-Block in `scripts/audit/company-banking-dependency-grep.mjs`

### VPSR-10: Vitest Tests

- **sepa-pain-001-builder.test.ts**: Deterministische XML-Erzeugung, SHA256, Escaping

## Workflow (Manuell)

1. Run erstellen (mit `execution_date`)
2. Items hinzufügen
3. Validieren
4. **SEPA pain.001 generieren** (Button)
5. **Export genehmigen** (Approval-Gate)
6. **pain.001 herunterladen** (export.xml)
7. **Manuell bei der Bank einreichen** (außerhalb des Systems)
8. **Als manuell eingereicht markieren** (submission_reference, submitted_note)

## Technische Hinweise

- Debtor: `company_bank_accounts.account_holder`, `iban`, `bic`
- Vendor: `finance.vendors.name`/`legal_name`, `bank_iban`, `bank_bic`
- prepared_only bleibt WARNING – keine Änderung des operativen Status
