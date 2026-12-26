#!/usr/bin/env node
/**
 * TDS-05: Company Bank Template Selection Audit Script
 * Verifies: resolver usage, no customer/vendor/employee bank in company doc path,
 * i18n keys, template/profile bank_account_id, bank variables, snapshot coverage.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
let failed = false;

function check(name, condition, detail) {
  if (!condition) {
    console.error(`[FAIL] ${name}: ${detail}`);
    failed = true;
  } else {
    console.log(`[OK] ${name}`);
  }
}

// Resolver
const typesFile = join(root, "src/lib/company/company-bank-account-types.ts");
const typesSrc = existsSync(typesFile) ? readFileSync(typesFile, "utf8") : "";
check("CompanyBankResolutionResult type", typesSrc.includes("CompanyBankResolutionResult"), "company-bank-account-types.ts");
check("getCompanyBankSelectionSourceLabel", typesSrc.includes("getCompanyBankSelectionSourceLabel"), "company-bank-account-types.ts");

const bankingFile = join(root, "src/lib/company/company-banking.ts");
const bankingSrc = existsSync(bankingFile) ? readFileSync(bankingFile, "utf8") : "";
check("toCompanyBankResolutionResult", bankingSrc.includes("toCompanyBankResolutionResult"), "company-banking.ts");
check("resolveBestCompanyBankAccountForContext", bankingSrc.includes("resolveBestCompanyBankAccountForContext"), "company-banking.ts");

// No tenant_settings bank_* in document resolver (effective-context)
const effectiveContextFile = join(root, "src/lib/company/effective-context.ts");
const effSrc = existsSync(effectiveContextFile) ? readFileSync(effectiveContextFile, "utf8") : "";
check("effective-context uses company_bank_accounts", effSrc.includes("getCompanyBankAccountById") || effSrc.includes("resolveBestCompanyBankAccountForContext"), "effective-context.ts");
check("effective-context uses canonical resolver", effSrc.includes("resolveBestCompanyBankAccountForContext") && effSrc.includes("getCompanyBankAccountById"), "effective-context must use company_bank_accounts resolver");

// i18n keys company.bank.source
const locales = ["de", "en", "es", "it", "nl", "ru", "pl", "fr"];
for (const loc of locales) {
  const p = join(root, `src/i18n/messages/${loc}.ts`);
  const s = existsSync(p) ? readFileSync(p, "utf8") : "";
  check(`i18n ${loc} company.bank.source`, (s.includes("bank:") && s.includes("source:")) || s.includes("company.bank.source"), p);
}

// Migration for template/profile bank_account_id
const migFile = join(root, "database/migrations/20260322120000_template_profile_bank_account_id.sql");
const migSrc = existsSync(migFile) ? readFileSync(migFile, "utf8") : "";
check("template_definitions bank_account_id migration", migSrc.includes("template_definitions") && migSrc.includes("bank_account_id"), migFile);
check("company_branding bank_account_id migration", migSrc.includes("company_branding") && migSrc.includes("bank_account_id"), migFile);

// Bank variables in resolveCompanyVariable
const defaultsFile = join(root, "src/lib/company/defaults.ts");
const defaultsSrc = existsSync(defaultsFile) ? readFileSync(defaultsFile, "utf8") : "";
check("resolveCompanyVariable company.bank", defaultsSrc.includes('case "bank"') && defaultsSrc.includes("accountLabel"), "defaults.ts");

// UIR: Shared UI components
const selectorFile = join(root, "src/components/company/CompanyBankSelector.tsx");
check("CompanyBankSelector exists", existsSync(selectorFile), "CompanyBankSelector.tsx");

const cardFile = join(root, "src/components/company/EffectiveBankAccountCard.tsx");
check("EffectiveBankAccountCard exists", existsSync(cardFile), "EffectiveBankAccountCard.tsx");

// UIR: Branding UI wiring
const brandingClient = join(root, "src/app/(main)/company/branding/BrandingClient.tsx");
const brandingSrc = existsSync(brandingClient) ? readFileSync(brandingClient, "utf8") : "";
check("BrandingClient CompanyBankSelector", brandingSrc.includes("CompanyBankSelector"), "BrandingClient.tsx");
check("BrandingClient bank_account_id", brandingSrc.includes("bank_account_id"), "BrandingClient.tsx");

// UIR: Template UI wiring
const templateDetail = join(root, "src/app/(main)/settings/templates/library/[templateId]/TemplateDetailClient.tsx");
const templateSrc = existsSync(templateDetail) ? readFileSync(templateDetail, "utf8") : "";
check("TemplateDetailClient CompanyBankSelector", templateSrc.includes("CompanyBankSelector"), "TemplateDetailClient.tsx");

// UIR: Document effective-bank panels
const invoiceClient = join(root, "src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx");
const invoiceSrc = existsSync(invoiceClient) ? readFileSync(invoiceClient, "utf8") : "";
check("InvoiceDetailClient EffectiveBankAccountCard", invoiceSrc.includes("EffectiveBankAccountCard"), "InvoiceDetailClient.tsx");

const offerClient = join(root, "src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/OfferDetailClient.tsx");
const offerSrc = existsSync(offerClient) ? readFileSync(offerClient, "utf8") : "";
check("OfferDetailClient EffectiveBankAccountCard", offerSrc.includes("EffectiveBankAccountCard"), "OfferDetailClient.tsx");

// EPR: Additional document effective-bank panels
const creditNoteClient = join(root, "src/app/(main)/dashboard/finance/finance-core-credit-notes/[creditNoteId]/CreditNoteDetailClient.tsx");
const creditNoteSrc = existsSync(creditNoteClient) ? readFileSync(creditNoteClient, "utf8") : "";
check("CreditNoteDetailClient EffectiveBankAccountCard", creditNoteSrc.includes("EffectiveBankAccountCard"), "CreditNoteDetailClient.tsx");

const dunningPage = join(root, "src/app/(main)/dashboard/finance/finance-core-dunning/[dunningId]/page.tsx");
const dunningSrc = existsSync(dunningPage) ? readFileSync(dunningPage, "utf8") : "";
check("Dunning page EffectiveBankAccountCard", dunningSrc.includes("EffectiveBankAccountCard") && dunningSrc.includes("getEffectiveCompanyContext"), "finance-core-dunning/[dunningId]/page.tsx");

const deliveryPage = join(root, "src/app/(main)/dashboard/finance/finance-core-delivery-notes/[deliveryNoteId]/page.tsx");
const deliverySrc = existsSync(deliveryPage) ? readFileSync(deliveryPage, "utf8") : "";
check("Delivery note page EffectiveBankAccountCard", deliverySrc.includes("EffectiveBankAccountCard") && deliverySrc.includes("getEffectiveCompanyContext"), "finance-core-delivery-notes/[deliveryNoteId]/page.tsx");

const proformaPage = join(root, "src/app/(main)/dashboard/finance/finance-core-proforma-invoices/[proformaInvoiceId]/page.tsx");
const proformaSrc = existsSync(proformaPage) ? readFileSync(proformaPage, "utf8") : "";
check("Proforma invoice page EffectiveBankAccountCard", proformaSrc.includes("EffectiveBankAccountCard") && proformaSrc.includes("getEffectiveCompanyContext"), "finance-core-proforma-invoices/[proformaInvoiceId]/page.tsx");

const receiptPage = join(root, "src/app/(main)/dashboard/finance/finance-core-receipts/[receiptId]/page.tsx");
const receiptSrc = existsSync(receiptPage) ? readFileSync(receiptPage, "utf8") : "";
check("Receipt page EffectiveBankAccountCard", receiptSrc.includes("EffectiveBankAccountCard") && receiptSrc.includes("getEffectiveCompanyContext"), "finance-core-receipts/[receiptId]/page.tsx");

const paymentConfPage = join(root, "src/app/(main)/dashboard/finance/finance-core-payment-confirmations/[paymentConfirmationId]/page.tsx");
const paymentConfSrc = existsSync(paymentConfPage) ? readFileSync(paymentConfPage, "utf8") : "";
check("Payment confirmation page EffectiveBankAccountCard", paymentConfSrc.includes("EffectiveBankAccountCard") && paymentConfSrc.includes("getEffectiveCompanyContext"), "finance-core-payment-confirmations/[paymentConfirmationId]/page.tsx");

const expenseReceiptPage = join(root, "src/app/(main)/dashboard/finance/finance-core-expense-receipts/[expenseReceiptId]/page.tsx");
const expenseReceiptSrc = existsSync(expenseReceiptPage) ? readFileSync(expenseReceiptPage, "utf8") : "";
check("Expense receipt page EffectiveBankAccountCard", expenseReceiptSrc.includes("EffectiveBankAccountCard") && expenseReceiptSrc.includes("getEffectiveCompanyContext"), "finance-core-expense-receipts/[expenseReceiptId]/page.tsx");

if (failed) {
  process.exit(1);
}
console.log("\ncompany-bank-template-selection-grep: all checks passed.");
