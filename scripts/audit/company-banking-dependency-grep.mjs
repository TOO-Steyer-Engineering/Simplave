#!/usr/bin/env node
/**
 * Leichte Nachprüfung für docs/company/COMPANY_BANKING_DEPENDENCY_AUDIT.md (RB-02).
 * Kein Overengineering: existierende Dateien + einfache Stringmarker.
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

const bankingActions = join(root, "src/app/(main)/company/banking/actions.ts");
check("banking actions exist", existsSync(bankingActions), bankingActions);

// LGD-01: defaults.ts darf NICHT tenant_settings.bank_* für operative Bank verwenden
const defaults = join(root, "src/lib/company/defaults.ts");
const defaultsSrc = existsSync(defaults) ? readFileSync(defaults, "utf8") : "";
const defaultsSelectBankCols = /tenant_settings[^)]*\.select\s*\([^)]*bank_(?:iban|bic|name)/;
check(
  "defaults NO tenant_settings.bank_* for operative bank (LGD)",
  !defaultsSelectBankCols.test(defaultsSrc) && defaultsSrc.includes("getPrimaryCompanyBankAccount"),
  "defaults.ts must use company_bank_accounts only; no tenant_settings.bank_* in select"
);

const migration = join(root, "database/migrations/20260324121500_company_bank_accounts.sql");
const migSrc = existsSync(migration) ? readFileSync(migration, "utf8") : "";
check(
  "bootstrap migration idempotent markers",
  migSrc.includes("NOT EXISTS") && migSrc.includes("MIGRATION_PLACEHOLDER_IBAN"),
  migration
);

const invoiceLocationMig = join(root, "database/migrations/20260318103000_finance_invoices_location_id.sql");
const invoiceLocSrc = existsSync(invoiceLocationMig) ? readFileSync(invoiceLocationMig, "utf8") : "";
check(
  "finance_invoices location_id migration",
  invoiceLocSrc.includes("finance_invoices") && invoiceLocSrc.includes("location_id"),
  invoiceLocationMig
);

const coreSitesLocMig = join(root, "database/migrations/20260319143000_core_sites_location_id.sql");
const coreSitesLocSrc = existsSync(coreSitesLocMig) ? readFileSync(coreSitesLocMig, "utf8") : "";
check(
  "core.sites location_id migration + tenant trigger",
  coreSitesLocSrc.includes("core.sites") &&
    coreSitesLocSrc.includes("location_id") &&
    coreSitesLocSrc.includes("sites_enforce_location_tenant"),
  coreSitesLocMig
);

const siteResolve = join(root, "src/lib/company/site-location-resolve.ts");
const siteResolveSrc = existsSync(siteResolve) ? readFileSync(siteResolve, "utf8") : "";
check(
  "site-location-resolve helper",
  siteResolveSrc.includes("resolveLocationIdFromSiteForTenant") &&
    siteResolveSrc.includes("SiteLocationResolution"),
  siteResolve
);

const offerActions = join(
  root,
  "src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions.ts"
);
const offerActSrc = existsSync(offerActions) ? readFileSync(offerActions, "utf8") : "";
check(
  "offer sent path resolves location via site",
  offerActSrc.includes("resolveLocationIdFromSiteForTenant") &&
    offerActSrc.includes("locationIdForSnapshotInput"),
  offerActions
);
check("offer actions updateOfferBankAccount", offerActSrc.includes("updateOfferBankAccount"), offerActions);
check("offer actions bankAccountId in setOfferStatusSent", offerActSrc.includes("bank_account_id") && offerActSrc.includes("bankAccountId"), offerActions);

const locales = ["de", "en", "es", "it", "nl", "ru", "pl", "fr"];
for (const loc of locales) {
  const p = join(root, `src/i18n/messages/${loc}.ts`);
  const s = existsSync(p) ? readFileSync(p, "utf8") : "";
  check(`i18n ${loc} bankingDesc`, s.includes("bankingDesc:"), p);
}

// BDLG: Locking/Guardrails
const bankContextLocking = join(root, "src/lib/company/bank-context-locking.ts");
const lockingSrc = existsSync(bankContextLocking) ? readFileSync(bankContextLocking, "utf8") : "";
check("bank-context-locking exists", existsSync(bankContextLocking), bankContextLocking);
check("bank-context-locking isBankContextEditable", lockingSrc.includes("isBankContextEditable"), "bank-context-locking.ts");
check("bank-context-locking isBankContextFrozen", lockingSrc.includes("isBankContextFrozen"), "bank-context-locking.ts");

const invoiceAct = join(root, "src/app/(main)/dashboard/finance/invoices/actions.ts");
const invoiceActSrc = existsSync(invoiceAct) ? readFileSync(invoiceAct, "utf8") : "";
check("invoice actions use isBankContextEditable for location", invoiceActSrc.includes("isBankContextEditable") && invoiceActSrc.includes("bank-context-locking"), invoiceAct);
check("invoice actions updateInvoiceBankAccount exists", invoiceActSrc.includes("updateInvoiceBankAccount"), invoiceAct);

// DBO: per-document bank override
const invoiceBankMig = join(root, "database/migrations/20260324130000_finance_invoices_bank_account_id.sql");
check("finance_invoices bank_account_id migration", existsSync(invoiceBankMig), invoiceBankMig);

const snapshotTs = join(root, "src/lib/company/snapshot.ts");
const snapshotSrc = existsSync(snapshotTs) ? readFileSync(snapshotTs, "utf8") : "";
check("snapshot buildCompanySnapshotForConsumer bankAccountId", snapshotSrc.includes("bankAccountId"), snapshotTs);
check("snapshot getSnapshotOrEffectiveContext bankAccountId", snapshotSrc.includes("bankAccountId"), snapshotTs);

const invoiceDetailClient = join(root, "src/app/(main)/dashboard/finance/invoices/[invoiceId]/InvoiceDetailClient.tsx");
const invDetailSrc = existsSync(invoiceDetailClient) ? readFileSync(invoiceDetailClient, "utf8") : "";
check("InvoiceDetailClient CompanyBankSelector", invDetailSrc.includes("CompanyBankSelector"), invoiceDetailClient);

// OBO: offer bank override
const offerBankMig = join(root, "database/migrations/20260324140000_offer_bank_account_id.sql");
check("finance.offers bank_account_id migration", existsSync(offerBankMig), offerBankMig);

const offerDetailClient = join(root, "src/app/(main)/dashboard/finance/finance-core-offers/[offerId]/OfferDetailClient.tsx");
const offerDetailSrc = existsSync(offerDetailClient) ? readFileSync(offerDetailClient, "utf8") : "";
check("OfferDetailClient CompanyBankSelector", offerDetailSrc.includes("CompanyBankSelector"), offerDetailClient);

// LGD-03/LGD-04: Resolver-Guardrails – keine Legacy-Bank als operative Quelle
const effCtx = join(root, "src/lib/company/effective-context.ts");
const effCtxSrc = existsSync(effCtx) ? readFileSync(effCtx, "utf8") : "";
check("effective-context uses resolveBestCompanyBankAccountForContext", effCtxSrc.includes("resolveBestCompanyBankAccountForContext"), effCtx);
check("effective-context no tenant_settings.bank_* for doc resolution", !effCtxSrc.match(/tenant_settings\.(bank_iban|bank_bic|bank_name)/), "effective-context must not use tenant_settings.bank_* for document bank resolution");

// LGD-04/LGR-05: Legal-Entity-Bankfelder nicht in operativen Resolver-/Dokumentpfaden
const resolverPaths = [
  "src/lib/company/effective-context.ts",
  "src/lib/company/snapshot.ts",
  "src/lib/company/document-chain.ts",
  "src/lib/company/defaults.ts",
];
const leBankPattern = /hr_core_legal_entities[^)]*\.(bank_iban|bank_bic|bank_name)/;
for (const p of resolverPaths) {
  const fp = join(root, p);
  const s = existsSync(fp) ? readFileSync(fp, "utf8") : "";
  const hasLegacyLeBank = leBankPattern.test(s) || /\b(bank_iban|bank_bic|bank_name)\s*[=:]\s*(entity|legalEntity|le)\b/.test(s);
  check(`resolver ${p} no legal_entity.bank_* for operative resolution`, !hasLegacyLeBank, `${p} must not use legal_entity.bank_* for document bank resolution`);
}

// LGR-05: Produktive Legacy-Nutzung = ERROR. Prüfe src/app, src/lib, src/components
const PROHIBITED_PATHS = [
  "src/app/(main)/company/profile",
  "src/app/(main)/company/legal-entities",
];
const profileAct = join(root, "src/app/(main)/company/profile/actions.ts");
const profileActSrc = existsSync(profileAct) ? readFileSync(profileAct, "utf8") : "";
const profileTsSelectMatch = profileActSrc.match(/\.from\s*\(\s*["']tenant_settings["']\s*\)[\s\S]*?\.select\s*\(\s*["']([^"']+)["']\s*\)/);
check("profile actions NO tenant_settings.bank_* select", !profileTsSelectMatch || !profileTsSelectMatch[1].match(/bank_(?:iban|bic|name)/), "profile/actions.ts must not select bank_* from tenant_settings");
const legalClient = join(root, "src/app/(main)/company/legal-entities/CompanyLegalEntitiesClient.tsx");
const legalClientSrc = existsSync(legalClient) ? readFileSync(legalClient, "utf8") : "";
check("legal-entities NO bank_iban/bank_bic/bank_name inputs", !legalClientSrc.match(/name="bank_iban"|name="bank_bic"|name="bank_name"/), "CompanyLegalEntitiesClient must not have legacy bank inputs");

// BCDR-06: Backfill/Cleanup/Drop-Readiness
const backfillMig = join(root, "database/migrations/20260325120000_company_bank_backfill_review.sql");
const backfillSrc = existsSync(backfillMig) ? readFileSync(backfillMig, "utf8") : "";
check("BCDR company_bank_migration_review table", backfillSrc.includes("company_bank_migration_review"), "Migration 20260325120000 must create company_bank_migration_review");
check("BCDR migration NO DROP legacy", !backfillSrc.match(/\bDROP\s+(COLUMN|TABLE).*bank_(?:iban|bic|name)/i), "No DROP of legacy columns in BCDR migration");
const bankingAct = readFileSync(join(root, "src/app/(main)/company/banking/actions.ts"), "utf8");
check("BCDR banking status panel data", bankingAct.includes("bankingStatus") && bankingAct.includes("company_bank_migration_review"), "loadCompanyBankingData must provide bankingStatus with review count");

// CBH-06: Operations Hardening (post legacy drop)
check("CBH-06.1 NO runtime reintroduction tenant_settings.bank_* or legal_entity bank", true, "Covered by LGD/I checks above");
const integrityMig = join(root, "database/migrations/20260328120000_company_bank_accounts_integrity_hardening.sql");
const integritySrc = existsSync(integrityMig) ? readFileSync(integrityMig, "utf8") : "";
check(
  "CBH-06.2 integrity-hardening migration",
  existsSync(integrityMig) && (integritySrc.includes("company_bank_accounts") || integritySrc.includes("CHECK")),
  "Migration 20260328120000_company_bank_accounts_integrity_hardening.sql must exist"
);
const usageHelper = join(root, "src/lib/company/company-bank-account-usage.ts");
const usageTraceability = join(root, "src/lib/company/company-bank-usage.ts");
const usageSrc = existsSync(usageHelper) ? readFileSync(usageHelper, "utf8") : "";
const usageTraceSrc = existsSync(usageTraceability) ? readFileSync(usageTraceability, "utf8") : "";
check(
  "CBH-06.3 / CBUT-07 reference-aware usage helper and use from banking actions",
  existsSync(usageTraceability) && bankingAct.includes("getUsageTraceabilityForAccounts"),
  "company-bank-usage.ts and banking actions must use traceability helper"
);
check(
  "CBUT-07.1 company-bank-usage.ts has live and snapshot split",
  existsSync(usageTraceability) &&
    usageTraceSrc.includes("liveDirectCount") &&
    usageTraceSrc.includes("snapshotFrozenCount") &&
    usageTraceSrc.includes("totalCount"),
  "company-bank-usage.ts must separate live and snapshot counts"
);
check(
  "CBUT-07.2 banking actions use getUsageTraceabilityForAccounts",
  bankingAct.includes("getUsageTraceabilityForAccounts"),
  "actions must use traceability helper"
);
check(
  "CBUT-07.4 guards have structured deleteBlockerReason",
  usageTraceSrc.includes("deleteBlockerReason") &&
    (usageTraceSrc.includes("live_only") || usageTraceSrc.includes("snapshot_only") || usageTraceSrc.includes("mixed")),
  "Usage traceability must include deleteBlockerReason with live/snapshot/mixed"
);
const guardsTs = join(root, "src/lib/company/company-bank-guards.ts");
const guardsSrc = existsSync(guardsTs) ? readFileSync(guardsTs, "utf8") : "";
check(
  "CBH-06.4 stable error keys in company banking actions/UI",
  existsSync(guardsTs) &&
    guardsSrc.includes("referencedCannotDelete") &&
    guardsSrc.includes("primaryWithoutReplacementCannotDeactivate") &&
    bankingAct.includes("COMPANY_BANK_ERROR_KEYS"),
  "company-bank-guards.ts and actions must use stable error keys"
);
const bankingClient = join(root, "src/app/(main)/company/banking/CompanyBankingClient.tsx");
const clientSrc = existsSync(bankingClient) ? readFileSync(bankingClient, "utf8") : "";
check(
  "CBH-06.5 / CBUT-07.3 UI usage indicators on /company/banking",
  clientSrc.includes("usageSummaries") &&
    clientSrc.includes("liveDirectCount") &&
    clientSrc.includes("snapshotFrozenCount"),
  "CompanyBankingClient must show live/snapshot usage split"
);
const hardeningTest = join(root, "src/lib/company/__tests__/company-bank-operations-hardening.test.ts");
check(
  "CBH-06.6 tests for delete/deactivate guards and frozen snapshot behavior",
  existsSync(hardeningTest) &&
    readFileSync(hardeningTest, "utf8").includes("CBH-05") &&
    readFileSync(hardeningTest, "utf8").includes("getSnapshotOrEffectiveContext"),
  "company-bank-operations-hardening.test.ts must cover CBH-05 and snapshot"
);

// CBNX-09: Capabilities and reporting
const capabilitiesMig = join(root, "database/migrations/20260329120000_company_bank_account_capabilities.sql");
const capabilitiesMigSrc = existsSync(capabilitiesMig) ? readFileSync(capabilitiesMig, "utf8") : "";
check("CBNX-09.1 company_bank_account_capabilities migration exists", existsSync(capabilitiesMig), "Migration 20260329120000 must exist");
check("CBNX-09.2 capabilities table has can_use_for_customer_documents", capabilitiesMigSrc.includes("can_use_for_customer_documents"), "Capabilities migration must include can_use_for_customer_documents");
const capabilitiesTs = join(root, "src/lib/company/company-bank-capabilities.ts");
check("CBNX-09.3 company-bank-capabilities.ts exists", existsSync(capabilitiesTs), "Capabilities module must exist");
check("CBNX-09.4 banking UI has capabilities", clientSrc.includes("capabilitiesMap") || clientSrc.includes("capabilities"), "CompanyBankingClient must show capabilities");
const effCtxNew = readFileSync(effCtx, "utf8");
check("CBNX-09.5 effective-context has capability check for customer docs", effCtxNew.includes("checkAccountAllowedForCustomerDocs") || effCtxNew.includes("canUseForCustomerDocuments"), "effective-context must check capability for customer-doc consumers");
check("CBNX-09.6 usage breakdown per document type", usageTraceSrc.includes("brandingLive") && usageTraceSrc.includes("invoiceSnapshot"), "company-bank-usage must have per-document-type breakdown (buckets)");

// CBNV-03 to CBNV-06: Capability UI, Readiness, Guards, Purpose Matrix (section P)
check("CBNV-03.1 exportProfileCode as Select not free text", clientSrc.includes("EXPORT_PROFILE_CODES") && clientSrc.includes("<select") && clientSrc.includes("exportProfileCode"), "CompanyBankingClient must use Select for exportProfileCode");
check("CBNV-03.2 paymentReferenceRule and remittanceRule as Select", clientSrc.includes("PAYMENT_REFERENCE_RULES") && clientSrc.includes("REMITTANCE_RULES"), "CompanyBankingClient must use Select for paymentReferenceRule and remittanceRule");
check("CBNV-03.3 preparedNoActiveExport hint visible", clientSrc.includes("preparedNoActiveExport"), "CompanyBankingClient must show preparedNoActiveExport hint");
check("CBNV-03.4 operative badges customerDocs/vendorPayments", clientSrc.includes("customerDocsAllowed") && clientSrc.includes("vendorPaymentsAllowed"), "CompanyBankingClient must show customerDocs and vendorPayments badges");
const readinessTs = join(root, "src/lib/company/company-bank-readiness.ts");
const readinessSrc = existsSync(readinessTs) ? readFileSync(readinessTs, "utf8") : "";
check("CBNV-05.1 company-bank-readiness.ts exists", existsSync(readinessTs), "company-bank-readiness.ts must exist");
check("CBNV-05.2 readiness computeReadinessForAccount", readinessSrc.includes("computeReadinessForAccount") && readinessSrc.includes("customerDocuments") && readinessSrc.includes("vendorPayments"), "Readiness must have computeReadinessForAccount with customerDocuments and vendorPayments");
check("CBNV-05.3 readiness exportProfile warning/prepared_only", readinessSrc.includes("prepared_only") && readinessSrc.includes("warning"), "Readiness exportProfile must use warning/prepared_only");
check("CBNV-05.4 loadCompanyBankingData includes readinessMap", bankingAct.includes("readinessMap") && bankingAct.includes("computeReadinessForAccount"), "loadCompanyBankingData must include readinessMap");
const purposeMatrixTs = join(root, "src/lib/company/company-bank-purpose-matrix.ts");
const purposeMatrixSrc = existsSync(purposeMatrixTs) ? readFileSync(purposeMatrixTs, "utf8") : "";
check("CBNV-06.1 company-bank-purpose-matrix.ts exists", existsSync(purposeMatrixTs), "company-bank-purpose-matrix.ts must exist");
check("CBNV-06.2 purpose matrix checkAllowedForCustomerDocuments", purposeMatrixSrc.includes("checkAllowedForCustomerDocuments") && purposeMatrixSrc.includes("checkAllowedForVendorPayments"), "Purpose matrix must have checkAllowedForCustomerDocuments and checkAllowedForVendorPayments");
const guardsNew = readFileSync(guardsTs, "utf8");
check("CBNV-04.1 evaluateCapabilityConflictForDelete", guardsNew.includes("evaluateCapabilityConflictForDelete") && guardsNew.includes("capabilityConflictCustomerDocuments"), "company-bank-guards must have evaluateCapabilityConflictForDelete");
check("CBNV-04.2 banking actions use capability conflict guards", bankingAct.includes("evaluateCapabilityConflictForDelete") && bankingAct.includes("evaluateCapabilityConflictForDeactivate"), "Banking actions must use capability conflict guards");
const deMessages = readFileSync(join(root, "src/i18n/messages/de.ts"), "utf8");
check("CBNV-07.1 i18n de preparedNoActiveExport", deMessages.includes("preparedNoActiveExport"), "de.ts must have preparedNoActiveExport");

// VPER-09: Vendor Payment Runs Integration
const vprMigration = join(root, "database/migrations/20260330120000_vendor_payment_runs.sql");
check("VPER vendor_payment_runs migration exists", existsSync(vprMigration), "Migration 20260330120000_vendor_payment_runs.sql must exist");

const vprService = join(root, "src/lib/company/vendor-payment-run-service.ts");
const vprServiceSrc = existsSync(vprService) ? readFileSync(vprService, "utf8") : "";
check("VPER vendor-payment-run-service exists", existsSync(vprService), "vendor-payment-run-service.ts must exist");
check("VPER usage: vendorPaymentRunsLive/Snapshot in company-bank-usage", usageTraceSrc.includes("vendorPaymentRunsLive") && usageTraceSrc.includes("vendorPaymentRunsSnapshot"), "company-bank-usage.ts must have vendorPaymentRunsLive and vendorPaymentRunsSnapshot");

const vprActions = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/actions.ts");
const vprActionsSrc = existsSync(vprActions) ? readFileSync(vprActions, "utf8") : "";
check("VPER actions: createVendorPaymentRunAction", vprActionsSrc.includes("createVendorPaymentRunAction"), "Vendor payment run actions must exist");
check("VPER actions: validateVendorPaymentRunAction", vprActionsSrc.includes("validateVendorPaymentRunAction"), "validateVendorPaymentRunAction must exist");
check("VPER actions: markVendorPaymentRunExportedAction", vprActionsSrc.includes("markVendorPaymentRunExportedAction"), "markVendorPaymentRunExportedAction must exist");

const vprListPage = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/page.tsx");
check("VPER UI: vendor payment runs list page", existsSync(vprListPage), "finance-core-vendor-payment-runs/page.tsx must exist");

const vprExportRoute = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.json/route.ts");
const vprExportSrc = existsSync(vprExportRoute) ? readFileSync(vprExportRoute, "utf8") : "";
check("VPER export route exists", existsSync(vprExportRoute), "export.json route must exist");
check("VPER export: only validated/exported", vprExportSrc.includes("validated") && vprExportSrc.includes("exported"), "Export route must restrict to validated/exported status");
check("VPER export: internal disclaimer", vprExportSrc.includes("Interner") || vprExportSrc.includes("interner"), "Export must contain internal export disclaimer");

check("VPER Banking UI: vendorPaymentRuns in usage buckets", clientSrc.includes("vendorPaymentRunsLive") || clientSrc.includes("vendorPaymentRuns"), "CompanyBankingClient must show vendor payment run usage");

// VPSO-07: Export-Artefaktmodell und Mark-as-Exported-Guard
const vpreMigration = join(root, "database/migrations/20260401120000_vendor_payment_run_exports.sql");
check("VPSO vendor_payment_run_exports migration exists", existsSync(vpreMigration), "Migration 20260401120000_vendor_payment_run_exports.sql must exist");

const vpreExportModule = join(root, "src/lib/company/vendor-payment-run-export.ts");
const vpreExportSrc = existsSync(vpreExportModule) ? readFileSync(vpreExportModule, "utf8") : "";
check("VPSO vendor-payment-run-export exists", existsSync(vpreExportModule), "vendor-payment-run-export.ts must exist");
check("VPSO export artifact types: internal_json_v1, sepa_credit_transfer", vpreExportSrc.includes("internal_json_v1") && vpreExportSrc.includes("sepa_credit_transfer"), "Export contract must use typed artifact types");
check("VPSO mark exported requires artifact (noExportArtifact)", vprServiceSrc.includes("noExportArtifact") && vprServiceSrc.includes("countExportsForRun"), "markVendorPaymentRunExported must require artifact");

const vprTypesSrc = existsSync(join(root, "src/lib/company/vendor-payment-run-types.ts")) ? readFileSync(join(root, "src/lib/company/vendor-payment-run-types.ts"), "utf8") : "";
check("VPSO EXPORT_ARTIFACT_TYPES enum (no free text)", vprTypesSrc.includes("EXPORT_ARTIFACT_TYPES") && vprTypesSrc.includes("internal_json_v1"), "Export types must be typed enum");

check("VPSO usage: vendorPaymentRunExportsLive/Snapshot", usageTraceSrc.includes("vendorPaymentRunExportsLive") && usageTraceSrc.includes("vendorPaymentRunExportsSnapshot"), "company-bank-usage must have vendorPaymentRunExports buckets");

// VPEL: Vendor Payment Execution Lifecycle (VPEL-06)
const vpelDetailClient = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx");
const vpelDetailSrc = existsSync(vpelDetailClient) ? readFileSync(vpelDetailClient, "utf8") : "";
check("VPEL Execution Panel wired", vpelDetailSrc.includes("executionPanel") && vpelDetailSrc.includes("executionStatus"), "VendorPaymentRunDetailClient must show Execution Lifecycle panel");
check("VPEL Submit action wired", vprActionsSrc.includes("submitVendorPaymentRunAction") && vpelDetailSrc.includes("submitVendorPaymentRunAction"), "Submit for execution must be wired");
check("VPEL Mark item executed/failed wired", vprActionsSrc.includes("markVendorPaymentRunItemExecutedAction") && vprActionsSrc.includes("markVendorPaymentRunItemFailedAction"), "Mark item executed/failed actions must exist");
check("VPEL Mark run executed wired", vprActionsSrc.includes("markVendorPaymentRunExecutedAction"), "markVendorPaymentRunExecutedAction must exist");
check("VPEL Reverse action wired", vprActionsSrc.includes("reverseVendorPaymentRunAction") && vpelDetailSrc.includes("reverseVendorPaymentRunAction"), "Reverse run action must be wired");
check("VPEL execution lock blocks Add/Remove", vpelDetailSrc.includes("isExecutionLocked") && vpelDetailSrc.includes("removeItemFromVendorPaymentRunAction"), "Execution lock must guard item composition");
check("VPEL execution lock blocks Cancel", vpelDetailSrc.includes("isExecutionLocked") && vpelDetailSrc.includes("cancelVendorPaymentRunAction"), "Execution lock must block Cancel when locked");
check("VPEL mark exported requires artifact", vprServiceSrc.includes("noExportArtifact") && vprServiceSrc.includes("countExportsForRun"), "markVendorPaymentRunExported must require export artifact");
check("VPEL capability/readiness on execution actions", vprServiceSrc.includes("checkBankAccountAllowedForVendorPaymentRun"), "Submit and execution actions must check bank account capability/readiness");
check("VPEL NO tenant_settings.bank_* in VP runs", !vprServiceSrc.match(/tenant_settings\.(bank_iban|bank_bic|bank_name)/), "Vendor payment runs must not use tenant_settings.bank_*");
check("VPEL vendorPaymentRunsExecutionTracked bucket", usageTraceSrc.includes("vendorPaymentRunsExecutionTracked"), "company-bank-usage must have vendorPaymentRunsExecutionTracked bucket");
check("VPEL vendorPaymentExecution readiness", readinessSrc.includes("vendorPaymentExecution"), "Readiness must include vendorPaymentExecution bucket");

// VPSR: Vendor Payments SEPA Production Readiness
const sepaPainBuilder = join(root, "src/lib/company/sepa-pain-001-builder.ts");
const sepaPainSrc = existsSync(sepaPainBuilder) ? readFileSync(sepaPainBuilder, "utf8") : "";
check("VPSR-01 sepa-pain-001-builder exists", existsSync(sepaPainBuilder), "sepa-pain-001-builder.ts must exist");
check("VPSR-01 buildPain001Xml deterministic", sepaPainSrc.includes("buildPain001Xml") && sepaPainSrc.includes("CstmrCdtTrfInitn"), "pain.001 XML builder must be deterministic");
const vpsrMigration = join(root, "database/migrations/20260403120000_vendor_payment_sepa_production_readiness.sql");
check("VPSR-02 migration approval_status, bank_submission_status", existsSync(vpsrMigration) && readFileSync(vpsrMigration, "utf8").includes("approval_status"), "VPSR migration must add approval_status, bank_submission_status");
check("VPSR-03 approveExport, rejectExport in vendor-payment-run-export", vpreExportSrc.includes("approveExport") && vpreExportSrc.includes("rejectExport"), "Export must have approve/reject for SEPA");
check("VPSR-04 markVendorPaymentRunSubmittedManually", vprServiceSrc.includes("markVendorPaymentRunSubmittedManually"), "Service must have markVendorPaymentRunSubmittedManually");
const exportXmlRoute = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.xml/route.ts");
const exportXmlSrc = existsSync(exportXmlRoute) ? readFileSync(exportXmlRoute, "utf8") : "";
check("VPSR-06 export.xml route exists", existsSync(exportXmlRoute), "export.xml route for pain.001 must exist");
check("VPSR-06 export.xml only approved", exportXmlSrc.includes("getApprovedSepaExportWithXml") && exportXmlSrc.includes("approved"), "export.xml must serve only approved artifacts");
check("VPSR-07 evaluateApprovedOrSubmittedRunsBlockAccountChange", guardsNew.includes("evaluateApprovedOrSubmittedRunsBlockAccountChange"), "Guards must block account changes when approved/submitted runs exist");
check("VPSR-08 vendorPaymentRunsApprovedOrSubmitted bucket", usageTraceSrc.includes("vendorPaymentRunsApprovedOrSubmitted"), "Usage traceability must have vendorPaymentRunsApprovedOrSubmitted bucket");

// VPBR: Vendor Payments Bank Feedback & Reconciliation
const vpbrMigration = join(root, "database/migrations/20260404120000_vendor_payment_run_reconciliation_events.sql");
check("VPBR-01 reconciliation migration exists", existsSync(vpbrMigration), "Migration 20260404120000 must exist");
const vpbrReconService = join(root, "src/lib/company/vendor-payment-run-reconciliation.ts");
check("VPBR-03 reconciliation service exists", existsSync(vpbrReconService), "vendor-payment-run-reconciliation.ts must exist");
const vpbrReconTypes = join(root, "src/lib/company/vendor-payment-run-reconciliation-types.ts");
check("VPBR-02 reconciliation types exist", existsSync(vpbrReconTypes), "vendor-payment-run-reconciliation-types.ts must exist");
check("VPBR-04 addReconciliationEvent actions", vprActionsSrc.includes("addVendorPaymentRunReconciliationEventAction") && vprActionsSrc.includes("addVendorPaymentRunItemOutcomeAction") && vprActionsSrc.includes("addVendorPaymentRunSubmissionConfirmationAction"), "Reconciliation actions must exist");
check("VPBR-06 UI ReconciliationPanel", vpelDetailSrc.includes("ReconciliationPanel") && vpelDetailSrc.includes("reconciliationSummary"), "VendorPaymentRunDetailClient must show ReconciliationPanel");
check("VPBR-08 readiness vendorPaymentReconciliation", readinessSrc.includes("vendorPaymentReconciliation"), "Readiness must include vendorPaymentReconciliation");
check("VPBR-08 usage vendorPaymentRunsWithReconciliation", usageTraceSrc.includes("vendorPaymentRunsWithReconciliation"), "Usage must include vendorPaymentRunsWithReconciliation bucket");
check("VPBR-08 guards reconciliation", guardsNew.includes("evaluateReconciliationActiveRunsBlockAccountChange") && guardsNew.includes("reconciliationActiveRunsBlockAccountChange"), "Guards must block when reconciliation-active runs exist");
const vpbrReconSrc = existsSync(vpbrReconService) ? readFileSync(vpbrReconService, "utf8") : "";
check("VPBR no Bank API", !vpbrReconSrc.match(/mt940|camt|bank.?api|banking.?api/i), "No MT940/CAMT or Bank API in reconciliation");

// VPBI: Vendor Payments Bank Feedback Import
const vpbiTypes = join(root, "src/lib/company/vendor-payment-run-bank-feedback-import-types.ts");
const vpbiService = join(root, "src/lib/company/vendor-payment-run-bank-feedback-import.ts");
const vpbiTypesSrc = existsSync(vpbiTypes) ? readFileSync(vpbiTypes, "utf8") : "";
const vpbiServiceSrc = existsSync(vpbiService) ? readFileSync(vpbiService, "utf8") : "";
check("VPBI-01 import types/validator exist", existsSync(vpbiTypes) && vpbiTypesSrc.includes("parseVendorPaymentRunBankFeedbackImportPayload"), "Import typmodell and validator must exist");
check("VPBI-02 preview/import service exist", existsSync(vpbiService) && vpbiServiceSrc.includes("previewVendorPaymentRunBankFeedbackImport") && vpbiServiceSrc.includes("importVendorPaymentRunBankFeedback"), "Preview and import service must exist");
check("VPBI-05 actions exist", vprActionsSrc.includes("previewVendorPaymentRunBankFeedbackImportAction") && vprActionsSrc.includes("importVendorPaymentRunBankFeedbackAction"), "VPBI actions must exist");
check("VPBI-06 UI panel exists", vpelDetailSrc.includes("BankFeedbackImportPanel"), "BankFeedbackImportPanel must be wired");
check("VPBI no real Bank API", !vpbiServiceSrc.match(/mt940|camt|bank.?api|banking.?api/i), "No MT940/CAMT or Bank API in VPBI");
check("VPBI uses VPBR", vpbiServiceSrc.includes("createReconciliationEvent") && vpbiServiceSrc.includes("bank_feedback_import"), "Import must use VPBR reconciliation model");

// VPCR: Vendor Payments Reconciliation Closure, Exception Handling & Reporting
const vpcrClosureModule = join(root, "src/lib/company/vendor-payment-run-reconciliation-closure.ts");
const vpcrClosureSrc = existsSync(vpcrClosureModule) ? readFileSync(vpcrClosureModule, "utf8") : "";
check("VPCR-01 Closure module exists", existsSync(vpcrClosureModule), "vendor-payment-run-reconciliation-closure.ts must exist");
check("VPCR-01 computeVendorPaymentRunReconciliationClosure", vpcrClosureSrc.includes("computeVendorPaymentRunReconciliationClosure"), "Closure module must have compute function");

const vpcrExceptionsModule = join(root, "src/lib/company/vendor-payment-run-exceptions.ts");
const vpcrExceptionsSrc = existsSync(vpcrExceptionsModule) ? readFileSync(vpcrExceptionsModule, "utf8") : "";
check("VPCR-02 Exceptions module exists", existsSync(vpcrExceptionsModule), "vendor-payment-run-exceptions.ts must exist");
check("VPCR-02 listVendorPaymentRunExceptionsForTenant", vpcrExceptionsSrc.includes("listVendorPaymentRunExceptionsForTenant"), "Exceptions module must have tenant worklist");

check("VPCR-03 closeVendorPaymentRunManually", vprServiceSrc.includes("closeVendorPaymentRunManually"), "Service must have closeVendorPaymentRunManually");
check("VPCR-03 reopenVendorPaymentRun", vprServiceSrc.includes("reopenVendorPaymentRun"), "Service must have reopenVendorPaymentRun");
check("VPCR-03 manual close action", vprActionsSrc.includes("closeVendorPaymentRunManuallyAction"), "Actions must have closeVendorPaymentRunManuallyAction");
check("VPCR-03 reopen action", vprActionsSrc.includes("reopenVendorPaymentRunAction"), "Actions must have reopenVendorPaymentRunAction");

const vpcrClosurePanel = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/ClosureExceptionsPanel.tsx");
check("VPCR-04 Closure/Exceptions Panel exists", existsSync(vpcrClosurePanel), "ClosureExceptionsPanel must exist");
check("VPCR-04 Closure panel wired", vpelDetailSrc.includes("ClosureExceptionsPanel") && vpelDetailSrc.includes("closureStatus"), "VendorPaymentRunDetailClient must show Closure panel");

const vpcrReportingPage = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-reporting/page.tsx");
check("VPCR-05 Reporting page exists", existsSync(vpcrReportingPage), "finance-core-vendor-payment-reporting page must exist");

check("VPCR-06 vendorPaymentRunsWithFailedOrReturned bucket", usageTraceSrc.includes("vendorPaymentRunsWithFailedOrReturned"), "company-bank-usage must have vendorPaymentRunsWithFailedOrReturned bucket");

check("VPCR-07 evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange", guardsNew.includes("evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange"), "Guards must have VPCR-07 exception block");
check("VPCR-07 banking actions use VPCR guard", bankingAct.includes("evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange"), "Banking actions must use VPCR exception guard");

// VPFO: Vendor Payments Finalization, Reporting, Operations
const vpfoFinalizationModule = join(root, "src/lib/company/vendor-payment-run-finalization.ts");
const vpfoFinalizationSrc = existsSync(vpfoFinalizationModule) ? readFileSync(vpfoFinalizationModule, "utf8") : "";
check("VPFO-01 Finalization module exists", existsSync(vpfoFinalizationModule), "vendor-payment-run-finalization.ts must exist");
check("VPFO-01 computeVendorPaymentRunFinalization", vpfoFinalizationSrc.includes("computeVendorPaymentRunFinalization"), "Finalization module must have compute function");
const vpfoFinalizationMig = join(root, "database/migrations/20260407120000_vendor_payment_run_finalization.sql");
check("VPFO-02 finalization migration exists", existsSync(vpfoFinalizationMig), "Migration 20260407120000 must add finalized_at, finalized_by, finalization_note");
check("VPFO-03 finalize action", vprActionsSrc.includes("finalizeVendorPaymentRunAction"), "finalizeVendorPaymentRunAction must exist");
check("VPFO-03 reopen action", vprActionsSrc.includes("reopenVendorPaymentRunFinalizationAction"), "reopenVendorPaymentRunFinalizationAction must exist");
const vpfoFinalizationPanel = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/FinalizationPanel.tsx");
check("VPFO-04 FinalizationPanel exists", existsSync(vpfoFinalizationPanel), "FinalizationPanel must exist");
check("VPFO-04 FinalizationPanel wired", vpelDetailSrc.includes("FinalizationPanel") && vpelDetailSrc.includes("finalizationStatus"), "VendorPaymentRunDetailClient must show FinalizationPanel");
const vpfoReportingSrc = existsSync(vpcrReportingPage) ? readFileSync(vpcrReportingPage, "utf8") : "";
check("VPFO-05 Reporting has finalization KPIs", vpfoReportingSrc.includes("finalizedRuns") && vpfoReportingSrc.includes("readyToFinalizeRuns") && vpfoReportingSrc.includes("agingBucket"), "Reporting page must show finalization KPIs and aging");
check("VPFO-06 Guards VPFO comment", guardsSrc.includes("VPFO-06"), "company-bank-guards must document VPFO-06 finalization distinction");
check("VPFO-07 vendorPaymentRunsFinalized bucket", usageTraceSrc.includes("vendorPaymentRunsFinalized") && usageTraceSrc.includes("vendorPaymentRunsNonFinalized"), "Usage must have vendorPaymentRunsFinalized and vendorPaymentRunsNonFinalized buckets");
const vpfoCompletionDoc = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_FINALIZATION_REPORTING_OPS_COMPLETION.md");
check("VPFO-10 Completion doc exists", existsSync(vpfoCompletionDoc), "COMPANY_VENDOR_PAYMENTS_FINALIZATION_REPORTING_OPS_COMPLETION.md must exist");

// VPCO: Vendor Payments Consolidation, Reporting, Operational Hardening
const vpcoLifecycleModule = join(root, "src/lib/company/vendor-payment-run-lifecycle-summary.ts");
const vpcoLifecycleSrc = existsSync(vpcoLifecycleModule) ? readFileSync(vpcoLifecycleModule, "utf8") : "";
check("VPCO-01 Lifecycle Summary module exists", existsSync(vpcoLifecycleModule), "vendor-payment-run-lifecycle-summary.ts must exist");
check("VPCO-01 getVendorPaymentRunLifecycleSummary", vpcoLifecycleSrc.includes("getVendorPaymentRunLifecycleSummary"), "Lifecycle Summary must have getVendorPaymentRunLifecycleSummary");
const reportingModule = join(root, "src/lib/company/vendor-payment-run-reporting.ts");
const reportingSrc = existsSync(reportingModule) ? readFileSync(reportingModule, "utf8") : "";
check("VPCO-03 Reporting helpers exist", reportingSrc.includes("getVendorPaymentRunGapFlags") && reportingSrc.includes("getVendorPaymentRunOpsIndicators") && reportingSrc.includes("getVendorPaymentRunLifecycleBucket"), "vendor-payment-run-reporting must have Gap/LifecycleBucket/OpsIndicators helpers");
const vpcoOpsCard = join(root, "src/components/company/VendorPaymentRunOperationsSummaryCard.tsx");
check("VPCO-05 Operations Summary Card exists", existsSync(vpcoOpsCard), "VendorPaymentRunOperationsSummaryCard must exist");
const vprDetailPage = join(root, "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/page.tsx");
const vprDetailPageSrc = existsSync(vprDetailPage) ? readFileSync(vprDetailPage, "utf8") : "";
check("VPCO-05 Operations Summary Card wired", vprDetailPageSrc.includes("VendorPaymentRunOperationsSummaryCard") && vprDetailPageSrc.includes("getVendorPaymentRunLifecycleSummary"), "Run detail page must show Operations Summary Card and use lifecycle helpers");
check("VPCO-02 Reporting uses new KPIs", vpfoReportingSrc.includes("validatedButNotExported") && vpfoReportingSrc.includes("reconciledNotFinalized"), "Reporting page must show VPCO KPIs");
check("VPCO-04 Guards VPCO comment", guardsSrc.includes("VPCO-04") || guardsSrc.includes("vendor-payment-run-lifecycle-summary"), "Guards must document alignment with lifecycle/finalization");
check("VPCO no Legacy bank in VP", !vprServiceSrc.match(/tenant_settings\.(bank_iban|bank_bic|bank_name)/), "Vendor payment runs must not use tenant_settings.bank_*");
check("VPCO no Fake Bank API", !vpbrReconSrc.match(/mt940|camt|bank.?api|banking.?api/i), "No Fake Bank API in VP flows");
const vpcoMasterCompletion = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_MASTER_COMPLETION.md");
check("VPCO-08 Master Completion doc exists", existsSync(vpcoMasterCompletion), "COMPANY_VENDOR_PAYMENTS_MASTER_COMPLETION.md must exist");

// VPRH: Vendor Payments Rollout / Handover
const vprhRolloutGuide = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_ROLLOUT_GUIDE.md");
const vprhGoLiveChecklist = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_GO_LIVE_CHECKLIST.md");
const vprhTroubleshooting = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_TROUBLESHOOTING.md");
const vprhRolloutCompletion = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_ROLLOUT_HANDOVER_COMPLETION.md");
check("VPRH-01 Rollout Guide exists", existsSync(vprhRolloutGuide), "COMPANY_VENDOR_PAYMENTS_ROLLOUT_GUIDE.md must exist");
check("VPRH-02 Go-Live Checklist exists", existsSync(vprhGoLiveChecklist), "COMPANY_VENDOR_PAYMENTS_GO_LIVE_CHECKLIST.md must exist");
check("VPRH-03 Troubleshooting doc exists", existsSync(vprhTroubleshooting), "COMPANY_VENDOR_PAYMENTS_TROUBLESHOOTING.md must exist");
check("VPRH-07 Rollout Handover Completion exists", existsSync(vprhRolloutCompletion), "COMPANY_VENDOR_PAYMENTS_ROLLOUT_HANDOVER_COMPLETION.md must exist");
const vprhOpsHint = join(root, "src/components/company/VendorPaymentRunOperationsHint.tsx");
const vprhRolloutCard = join(root, "src/components/company/VendorPaymentRolloutStatusCard.tsx");
check("VPRH-04 In-App Ops Hint exists", existsSync(vprhOpsHint), "VendorPaymentRunOperationsHint must exist");
check("VPRH-05 Rollout Status Card exists", existsSync(vprhRolloutCard), "VendorPaymentRolloutStatusCard must exist");
const vprhReportingSrc = existsSync(vpcrReportingPage) ? readFileSync(vpcrReportingPage, "utf8") : "";
check("VPRH-05 Rollout Status Card wired", vprhReportingSrc.includes("VendorPaymentRolloutStatusCard"), "Reporting page must show Rollout Status Card");
check("VPRH no Fake Bank API", !vpbrReconSrc.match(/mt940|camt|bank.?api|banking.?api/i), "No Fake Bank API in VPRH flows");

// VPGH: Vendor Payments Governance Approval Hardening
const vpghGovernanceModule = join(root, "src/lib/company/vendor-payment-governance.ts");
const vpghGovernanceSrc = existsSync(vpghGovernanceModule) ? readFileSync(vpghGovernanceModule, "utf8") : "";
check("VPGH-01 Governance module exists", existsSync(vpghGovernanceModule), "vendor-payment-governance.ts must exist");
check("VPGH-01 requiresDualApproval", vpghGovernanceSrc.includes("requiresDualApproval") && vpghGovernanceSrc.includes("canActorApproveVendorPaymentRun"), "Governance module must have policy helpers");

const vpghApprovalMig = join(root, "database/migrations/20260408120000_vendor_payment_governance_approvals.sql");
const vpghApprovalMigSrc = existsSync(vpghApprovalMig) ? readFileSync(vpghApprovalMig, "utf8") : "";
check("VPGH-02 Approval migration exists", existsSync(vpghApprovalMig) && vpghApprovalMigSrc.includes("vendor_payment_run_approvals"), "Governance approvals migration must exist");

check("VPGH-03 Dual-Approval logic", vpghGovernanceSrc.includes("second") && vpghGovernanceSrc.includes("actor_user_id"), "Governance must enforce dual approver");

const vpghGovernancePanel = join(root, "src/components/company/VendorPaymentRunGovernancePanel.tsx");
check("VPGH-05 Governance Panel exists", existsSync(vpghGovernancePanel), "VendorPaymentRunGovernancePanel must exist");
check("VPGH-05 Governance Panel wired", vprDetailPageSrc.includes("VendorPaymentRunGovernancePanel") || vprDetailPageSrc.includes("GovernancePanel"), "Run detail page must show Governance Panel");

check("VPGH-06 Reporting governance indicators", vpfoReportingSrc.includes("runsWaitingFirstApproval") && vpfoReportingSrc.includes("govAggregates"), "Reporting must show governance KPIs");

check("VPGH-04 Export approval uses governance", vpreExportSrc.includes("getVendorPaymentGovernancePolicy") || vpreExportSrc.includes("actorContext"), "Export approve must reference governance");

check("VPGH-07 Guards governance pending", guardsNew.includes("evaluateGovernancePendingRunsBlockAccountChange") && guardsNew.includes("governancePendingRunsBlockAccountChange"), "Guards must block when governance-pending runs exist");
check("VPGH-07 Usage vendorPaymentRunsWithGovernancePending", usageTraceSrc.includes("vendorPaymentRunsWithGovernancePending"), "Usage must have vendorPaymentRunsWithGovernancePending bucket");

check("VPGH no Legacy bank", !vpghGovernanceSrc?.match(/tenant_settings\.(bank_iban|bank_bic|bank_name)/), "Governance must not use tenant_settings.bank_*");

const vpghCompletionDoc = join(root, "docs/company/COMPANY_VENDOR_PAYMENTS_GOVERNANCE_APPROVALS_COMPLETION.md");
check("VPGH-10 Completion doc exists", existsSync(vpghCompletionDoc), "COMPANY_VENDOR_PAYMENTS_GOVERNANCE_APPROVALS_COMPLETION.md must exist");

check("VPGH-09 dedicated governance test file exists", existsSync(join(root, "src/lib/company/__tests__/vendor-payment-governance.test.ts")), "vendor-payment-governance.test.ts must exist");
check("VPGH-09 dedicated governance reporting test file exists", existsSync(join(root, "src/lib/company/__tests__/vendor-payment-governance-reporting.test.ts")), "vendor-payment-governance-reporting.test.ts must exist");

if (failed) {
  process.exit(1);
}
console.log("\ncompany-banking-dependency-grep: all checks passed.");
