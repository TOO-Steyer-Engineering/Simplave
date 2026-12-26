# Company Bank Template Selection UI Completion (UIR)

**Version:** 2026-03-22  
**Spec:** company_bank_template_document_selection_ui_v1

## Scope

Implementation of UIR-01 through UIR-05: shared company bank UI primitives, Branding UI integration, Template editor integration, Effective Bank panels on document detail pages, tests/audit/completion docs.

## Files Changed

### UIR-01: Shared components

- `src/components/company/CompanyBankSelector.tsx` – reusable selector for canonical company bank accounts
- `src/components/company/EffectiveBankAccountCard.tsx` – reusable card for effective bank display
- `src/lib/company/effective-context.ts` – added `toEffectiveBankCardData` helper
- `src/i18n/messages/{de,en,es,it,nl,ru,pl,fr}.ts` – `company.bank.selector.*`, `company.bank.effective.*`, `company.branding.defaultBank*`, `templates.detail.bank*`

### UIR-02: Branding UI

- `src/app/(main)/company/branding/actions.ts` – `bank_account_id` in loadBranding, saveBrandingLetterhead; CompanyBranding type
- `src/app/(main)/company/branding/page.tsx` – load company bank accounts
- `src/app/(main)/company/branding/BrandingClient.tsx` – CompanyBankSelector, bank_account_id state and save

### UIR-03: Template UI

- `src/app/(main)/settings/templates/library/actions.ts` – `bank_account_id` in TemplateDefinitionRow, updateTemplateMeta
- `src/app/(main)/settings/templates/library/[templateId]/page.tsx` – load company bank accounts
- `src/app/(main)/settings/templates/library/[templateId]/TemplateDetailClient.tsx` – CompanyBankSelector, updateTemplateMeta

### UIR-04: Document effective-bank panels

- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx` – getEffectiveCompanyContext, toEffectiveBankCardData
- `src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx` – EffectiveBankAccountCard
- `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/page.tsx` – getEffectiveCompanyContext, toEffectiveBankCardData
- `src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/OfferDetailClient.tsx` – EffectiveBankAccountCard

### UIR-05: Audit and completion

- `docs/company/COMPANY_BANK_TEMPLATE_SELECTION_AUDIT.md` – updated C, H sections
- `scripts/audit/company-bank-template-selection-grep.mjs` – added UI component and wiring checks
- `docs/company/COMPANY_BANK_TEMPLATE_SELECTION_UI_COMPLETION.md` – this file

## Pages Wired

| Page | Component | Status |
|------|-----------|--------|
| `/company/branding` | CompanyBankSelector | OK |
| `/settings/templates/library/[templateId]` | CompanyBankSelector | OK |
| `/dashboard/finance/invoices/[invoiceId]` | EffectiveBankAccountCard | OK |
| `/dashboard/finance/finance-core-offers/[offerId]` | EffectiveBankAccountCard | OK |

## Unresolved WARNINGs

- Credit note, dunning, delivery note, proforma invoice, receipt, payment confirmation detail pages: Effective Bank panel not yet added. Architecture and shared components are ready; add when needed.

## Verification

- `npm run audit:company-bank-template-selection` – passes
- `npm run build` – passes
- i18n: DE, EN, ES, IT, NL, RU, PL, FR – all required keys added
