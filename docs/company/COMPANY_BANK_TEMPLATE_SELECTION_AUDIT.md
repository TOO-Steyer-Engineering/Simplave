# Company Bank Template Selection Audit (TDS-05 / UIR)

**Version:** 2026-03-22  
**Spec:** company_bank_template_document_selection_v1, company_bank_template_document_selection_ui_v1

## A. Resolver contract

| Check | Status | Path |
|-------|--------|------|
| CompanyBankResolutionResult type | OK | `src/lib/company/company-bank-account-types.ts` |
| toCompanyBankResolutionResult | OK | `src/lib/company/company-banking.ts` |
| getCompanyBankSelectionSourceLabel | OK | `src/lib/company/company-bank-account-types.ts` |
| COMPANY_BANK_RESOLUTION_PRIORITY_ORDER | OK | explicit → location → legal_entity → company |
| resolveBestCompanyBankAccountForContext | OK | `src/lib/company/company-banking.ts` |
| No tenant_settings bank_* in document resolver | OK | effective-context uses company_bank_accounts only |

## B. Template/Profile explicit preference

| Check | Status | Path |
|-------|--------|------|
| template_definitions.bank_account_id | OK | Migration `20260322120000_template_profile_bank_account_id.sql` |
| company_branding.bank_account_id | OK | Same migration |
| FK to company_bank_accounts | OK | ON DELETE SET NULL |
| Docs updated | OK | `docs/company/COMPANY_BANKING_ARCHITECTURE.md` |

## C. Document/UI visibility (UIR-01 to UIR-04)

| Check | Status | Path |
|-------|--------|------|
| CompanyBankSelector shared component | OK | `src/components/company/CompanyBankSelector.tsx` |
| EffectiveBankAccountCard shared component | OK | `src/components/company/EffectiveBankAccountCard.tsx` |
| Branding bank selector | OK | `BrandingClient.tsx` – CompanyBankSelector, saveBrandingLetterhead bank_account_id |
| Template bank selector | OK | `TemplateDetailClient.tsx` – CompanyBankSelector, updateTemplateMeta bank_account_id |
| Invoice effective-bank panel | OK | `InvoiceDetailClient.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext |
| Offer effective-bank panel | OK | `OfferDetailClient.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext |
| toEffectiveBankCardData helper | OK | `src/lib/company/effective-context.ts` |

## D. Snapshot/render coverage

| Check | Status | Path |
|-------|--------|------|
| getEffectiveCompanyContext bank path | OK | Uses resolveBestCompanyBankAccountForContext |
| overrideData.bank_account_id | OK | Explicit document/template override supported |
| Snapshot bank freeze | OK | snapshotData.bank merged when mode=snapshot |
| template_render | OK | Consumer in CONSUMER_ALLOWED_OVERRIDES with bank_account_id |

## E. Variable compatibility

| Check | Status | Path |
|-------|--------|------|
| company.bank.accountLabel | OK | resolveCompanyVariable |
| company.bank.iban, bic, bankName | OK | resolveCompanyVariable |
| company.bank.scope, selectionSourceLevel | OK | resolveCompanyVariable |

## F. Separation from customer/vendor/employee banking

| Check | Status | Path |
|-------|--------|------|
| Resolver uses company_bank_accounts only | OK | `company-banking.ts` |
| No finance customer/vendor bank in resolver | OK | No cross-read |
| company_bank_accounts RLS tenant-scoped | OK | Migration |

## G. Legacy field containment

| Check | Status | Path |
|-------|--------|------|
| tenant_settings bank_* in document resolver | OK | Excluded; effective-context does not use |
| tenant_settings bank_* in getCompanyDefaults | OK | Bootstrap fallback only when no company_bank_accounts primary |

## H. Document effective-bank panel rollout (EPR)

| Check | Status | Path |
|-------|--------|------|
| Credit note effective-bank panel | OK | `CreditNoteDetailClient.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (credit_note_pdf) |
| Dunning effective-bank panel | OK | `[dunningId]/page.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (dunning_pdf) |
| Delivery note effective-bank panel | OK | `[deliveryNoteId]/page.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (delivery_note_pdf) |
| Proforma invoice effective-bank panel | OK | `[proformaInvoiceId]/page.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (proforma_invoice_pdf) |
| Receipt effective-bank panel | OK | `[receiptId]/page.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (receipt_pdf) |
| Payment confirmation effective-bank panel | OK | `[paymentConfirmationId]/page.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (payment_confirmation_pdf) |
| Expense receipt effective-bank panel | OK | `[expenseReceiptId]/page.tsx` – EffectiveBankAccountCard, getEffectiveCompanyContext (expense_receipt_pdf) |

## I. Open warnings / next steps

| Item | Status | Notes |
|------|--------|-------|
| (none) | — | EPR rollout abgeschlossen. |
