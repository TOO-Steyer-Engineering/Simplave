# Company Bank Template & Document Selection – Completion Report

**Spec:** company_bank_template_document_selection_v1  
**Date:** 2026-03-22

## Scope

Implementation of TDS-01 through TDS-05 per JSON specification. Strict tenant-safe, auditable bank-account selection for templates, letterheads, invoices, offers, credit notes, dunning, proforma, receipts, payment confirmations, and document render consumers.

## Decisions

| Decision | Rationale |
|----------|-----------|
| CompanyBankResolutionResult as flattened success shape | Single inspectable type for all consumers; extends existing CompanyBankSelectionResult |
| bank_account_id on template_definitions AND company_branding | Two distinct concepts: per-template vs tenant-wide branding; no overlap |
| No tenant_settings bank_* in document resolver | Confirmed: effective-context uses company_bank_accounts only; defaults.ts fallback is bootstrap-only |
| Source label returns i18n key | UI translates via t(); compact helper for badges/tooltips |

## Files Changed

### TDS-01
- `src/lib/company/company-bank-account-types.ts` – CompanyBankResolutionResult, getCompanyBankSelectionSourceLabel
- `src/lib/company/company-banking.ts` – toCompanyBankResolutionResult
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` – company.bank.source.*

### TDS-02
- `supabase/migrations/20260322120000_template_profile_bank_account_id.sql` – bank_account_id on template_definitions, company_branding
- `docs/company/COMPANY_BANKING_ARCHITECTURE.md` – Consumer/default matrix

### TDS-05
- `docs/company/COMPANY_BANK_TEMPLATE_SELECTION_AUDIT.md` – Audit document
- `scripts/audit/company-bank-template-selection-grep.mjs` – Audit script
- `package.json` – audit:company-bank-template-selection script
- `src/lib/company/__tests__/company-banking-resolution.test.ts` – toCompanyBankResolutionResult, getCompanyBankSelectionSourceLabel tests

## Verification Results

```
npm run audit:company-bank-template-selection  ✓ all checks passed
npm run test                                   ✓ 136 passed
npm run build                                  ✓ Compiled successfully
```

## WARNINGs (Conscious Out-of-Scope / Deferred)

| Item | Reason | Next Step |
|------|--------|-----------|
| **TDS-03 UI wiring** | Full UI implementation deferred | Add CompanyBankSelector to BrandingClient; add to template edit; add EffectiveBankAccountCard to document detail pages |
| **TDS-04 pipeline tightening** | Pipeline already uses canonical resolver; template-level bank_account_id pass-through needs render callers to pass template.bank_account_id in overrideData | Wire template.bank_account_id into getEffectiveCompanyContext calls for template_render |

## Build / Test

Run: `npm run audit:company-bank-template-selection && npm run test && npm run build`
