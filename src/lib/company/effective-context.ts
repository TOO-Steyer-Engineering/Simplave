/**
 * D9: Effective Company Context
 * Snapshot-vs-Live-Regeln, Override-Prioritäten, typisierte Warnings/Errors.
 * Nutzt getCompanyDefaults als Basisschicht.
 *
 * LGD Guardrail: tenant_settings.bank_* und hr_core_legal_entities.bank_* sind KEINE
 * operative Resolver-Quelle. Bank-Auflösung erfolgt ausschließlich über:
 * - explicit override (bank_account_id) → company_bank_accounts
 * - resolveBestCompanyBankAccountForContext → company_bank_accounts
 * - snapshot-frozen Bank (aus vorheriger Auflösung)
 * Erlaubte Source-Labels: explicit, override, legal_entity_context/tenant_default via
 * company_bank_accounts, snapshot. Keine tenant_settings.bank_* als operative Quelle.
 *
 * BDLG-03: Verbindliche Reihenfolge für Bankkontext (und Kontext allgemein):
 * - persisted snapshot > explicit persisted document context > live resolution
 * - Für SNAPSHOT_REQUIRED-Consumer mit vorhandenem snapshotData: mode=snapshot,
 *   snapshot überschreibt Bank/Identity/HQ/LegalEntity/Branding. Änderungen an
 *   Company/Branding/Template-Bank wirken sich NICHT rückwirkend auf eingefrorene
 *   Dokumente aus.
 * - Live-Neuauflösung erfolgt nur bei mode=live oder wenn kein relevanter Snapshot existiert.
 */

import { getCompanyDefaults } from "./defaults";
import type {
  CompanyDefaultsIdentity,
  CompanyDefaultsHq,
  CompanyDefaultsLegalEntity,
  CompanyDefaultsBank,
  CompanyDefaultsBranding,
} from "./defaults";
import { createClient } from "@/lib/database/server";
import {
  getCompanyBankAccountById,
  resolveBestCompanyBankAccountForContext,
  companyBankAccountToDefaultsBankShape,
} from "@/lib/company/company-banking";
import { getEffectiveCapabilitiesForAccount } from "@/lib/company/company-bank-capabilities";
import type {
  CompanyBankAccount,
  CompanyBankAccountScope,
  CompanyBankSelectionSourceLevel,
} from "@/lib/company/company-bank-account-types";

export type EffectiveCompanyContextConsumer =
  | "invoice_pdf"
  | "credit_note_pdf"
  | "order_confirmation_pdf"
  | "dunning_pdf"
  | "delivery_note_pdf"
  | "hr_contract_pdf"
  | "hr_letter_pdf"
  | "proforma_invoice_pdf"
  | "receipt_pdf"
  | "expense_receipt_pdf"
  | "payment_confirmation_pdf"
  | "quote_preview"
  | "quote_pdf"
  | "template_preview"
  | "template_render"
  | "mail_signature"
  | "project_document"
  | "csv_export";

export type EffectiveCompanyContextMode = "live" | "snapshot";

export type AllowedCompanyOverrideField =
  | "display_name"
  | "email"
  | "phone"
  | "website"
  | "legal_entity_id"
  | "sender_block_name"
  | "sender_block_address"
  | "branding_profile_id"
  | "bank_account_id";

export type EffectiveCompanyContextWarnings = {
  missingHq: boolean;
  missingPrimaryLegalEntity: boolean;
  missingTaxFields: boolean;
  missingBankForInvoice: boolean;
  missingBranding: boolean;
  snapshotMissingButRequired: boolean;
  fallbackToPrimaryLegalEntity: boolean;
  invalidLegalEntityId: boolean;
  disallowedOverrideField: string[];
};

export type EffectiveCompanyContextErrors = {
  missingBankForInvoice: boolean;
};

export type SourceMapEntry = "snapshot" | "override" | "legal_entity_context" | "tenant_default";

export type EffectiveCompanyContextSourceMap = {
  identity: SourceMapEntry;
  hq: SourceMapEntry;
  legalEntity: SourceMapEntry;
  bank: SourceMapEntry;
  branding: SourceMapEntry;
};

export type EffectiveCompanyContextResult = {
  identity: CompanyDefaultsIdentity;
  hq: CompanyDefaultsHq;
  legalEntity: CompanyDefaultsLegalEntity;
  bank: CompanyDefaultsBank;
  branding: CompanyDefaultsBranding;
  mode: EffectiveCompanyContextMode;
  warnings: string[];
  errors: string[];
  sourceMap: EffectiveCompanyContextSourceMap;
};

export type EffectiveCompanyContextInput = {
  tenantId: string;
  consumer: EffectiveCompanyContextConsumer;
  legalEntityId?: string | null;
  /** CB-06: Standort für Bank-Priorität 2 */
  locationId?: string | null;
  overrideData?: Partial<Record<AllowedCompanyOverrideField, string | null>>;
  snapshotData?: Partial<{
    identity: Partial<CompanyDefaultsIdentity>;
    hq: Partial<CompanyDefaultsHq>;
    legalEntity: Partial<CompanyDefaultsLegalEntity>;
    bank: Partial<CompanyDefaultsBank>;
    branding: Partial<CompanyDefaultsBranding>;
  }>;
};

const SNAPSHOT_REQUIRED: EffectiveCompanyContextConsumer[] = [
  "invoice_pdf",
  "credit_note_pdf",
  "order_confirmation_pdf",
  "dunning_pdf",
  "delivery_note_pdf",
  "hr_contract_pdf",
  "hr_letter_pdf",
  "proforma_invoice_pdf",
  "quote_pdf",
  "template_render",
];

const LIVE_REQUIRED: EffectiveCompanyContextConsumer[] = [
  "template_preview",
  "mail_signature",
];

const CONSUMER_ALLOWED_OVERRIDES: Record<
  EffectiveCompanyContextConsumer,
  AllowedCompanyOverrideField[]
> = {
  invoice_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  credit_note_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  order_confirmation_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address"],
  dunning_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  delivery_note_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address"],
  hr_contract_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address"],
  hr_letter_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address"],
  proforma_invoice_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  receipt_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  expense_receipt_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address"],
  payment_confirmation_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  quote_preview: ["legal_entity_id", "display_name", "email", "sender_block_name", "sender_block_address"],
  quote_pdf: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id"],
  template_preview: ["legal_entity_id", "display_name", "branding_profile_id"],
  template_render: ["legal_entity_id", "sender_block_name", "sender_block_address", "bank_account_id", "branding_profile_id"],
  mail_signature: ["legal_entity_id", "display_name", "email", "phone"],
  project_document: ["legal_entity_id", "sender_block_name", "sender_block_address"],
  csv_export: [],
};

const ERROR_KEYS = {
  missingBankForInvoice: "company.effectiveContext.errors.missingBankForInvoice",
  bankResolverMissing: "company.effectiveContext.errors.bankResolverMissing",
  bankAccountNotAllowedForCustomerDocuments: "company.effectiveContext.errors.bankAccountNotAllowedForCustomerDocuments",
} as const;

/** Consumer mit Pflicht zur aufgelösten Unternehmens-Bankverbindung (CB-05/CB-06) */
const CONSUMERS_REQUIRING_COMPANY_BANK: EffectiveCompanyContextConsumer[] = [
  "invoice_pdf",
  "credit_note_pdf",
  "dunning_pdf",
  "proforma_invoice_pdf",
  "receipt_pdf",
  "payment_confirmation_pdf",
  "quote_pdf",
  "template_render",
];

function snapshotHasUsableBank(b: Partial<CompanyDefaultsBank> | undefined): boolean {
  if (!b) return false;
  return !!(b.iban?.trim() || b.bankName?.trim());
}

function defaultsBankFromResolution(
  account: CompanyBankAccount,
  sourceLevel: CompanyBankSelectionSourceLevel
): CompanyDefaultsBank {
  const shaped = companyBankAccountToDefaultsBankShape(account, sourceLevel);
  return {
    id: shaped.id,
    accountHolder: shaped.accountHolder,
    iban: shaped.iban,
    bic: shaped.bic,
    bankName: shaped.bankName,
    currencyCode: shaped.currencyCode,
    accountLabel: shaped.accountLabel,
    scope: shaped.scope,
    countryCode: shaped.countryCode,
    accountPurpose: shaped.accountPurpose,
    selectionSourceLevel: shaped.selectionSourceLevel,
  };
}

const WARNING_KEYS = {
  snapshotMissingButRequired: "company.effectiveContext.warnings.snapshotMissingButRequired",
  fallbackToPrimaryLegalEntity: "company.effectiveContext.warnings.fallbackToPrimaryLegalEntity",
  invalidLegalEntityId: "company.effectiveContext.warnings.invalidLegalEntityId",
  disallowedOverrideField: "company.effectiveContext.warnings.disallowedOverrideField",
} as const;

export function isSnapshotRequiredForConsumer(
  consumer: EffectiveCompanyContextConsumer
): boolean {
  return SNAPSHOT_REQUIRED.includes(consumer);
}

export function getAllowedCompanyOverrideFields(
  consumer: EffectiveCompanyContextConsumer
): readonly AllowedCompanyOverrideField[] {
  return CONSUMER_ALLOWED_OVERRIDES[consumer];
}

function resolveMode(
  consumer: EffectiveCompanyContextConsumer,
  hasSnapshotData: boolean
): EffectiveCompanyContextMode {
  if (LIVE_REQUIRED.includes(consumer)) return "live";
  if (SNAPSHOT_REQUIRED.includes(consumer) && hasSnapshotData) return "snapshot";
  if (SNAPSHOT_REQUIRED.includes(consumer)) return "live";
  return "live";
}

function mergeWithOverrides<T extends Record<string, string | null>>(
  base: T,
  overrides: Partial<T> | undefined,
  allowedKeys: readonly string[]
): T {
  if (!overrides) return base;
  const result = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    if (value != null && allowedKeys.includes(key)) {
      (result as Record<string, string | null>)[key] = value as string | null;
    }
  }
  return result;
}

function mergeBrandingWithOverrides(
  base: CompanyDefaultsBranding,
  overrides: Partial<CompanyDefaultsBranding> | undefined
): CompanyDefaultsBranding {
  if (!overrides) return base;
  const result: CompanyDefaultsBranding = { ...base };
  if (overrides.logoUrl !== undefined) result.logoUrl = overrides.logoUrl;
  if (overrides.primaryColor !== undefined) result.primaryColor = overrides.primaryColor;
  if (overrides.secondaryColor !== undefined) result.secondaryColor = overrides.secondaryColor;
  if (overrides.accentColor !== undefined) result.accentColor = overrides.accentColor;
  if (overrides.useLetterheadPdf !== undefined) result.useLetterheadPdf = overrides.useLetterheadPdf;
  if (overrides.documentHeader !== undefined) result.documentHeader = overrides.documentHeader;
  if (overrides.documentFooter !== undefined) result.documentFooter = overrides.documentFooter;
  return result;
}

export async function getEffectiveCompanyContext(
  input: EffectiveCompanyContextInput
): Promise<EffectiveCompanyContextResult> {
  const { tenantId, consumer, legalEntityId, locationId, overrideData, snapshotData } = input;
  const base = await getCompanyDefaults(tenantId);
  const supabase = await createClient();
  const allowedOverrides = getAllowedCompanyOverrideFields(consumer);
  const disallowedOverrideFields: string[] = [];

  if (overrideData) {
    for (const key of Object.keys(overrideData) as AllowedCompanyOverrideField[]) {
      if (!allowedOverrides.includes(key)) {
        disallowedOverrideFields.push(key);
      }
    }
  }

  const hasSnapshotData = !!(
    snapshotData &&
    (Object.keys(snapshotData.identity ?? {}).length > 0 ||
      Object.keys(snapshotData.hq ?? {}).length > 0 ||
      Object.keys(snapshotData.legalEntity ?? {}).length > 0 ||
      Object.keys(snapshotData.bank ?? {}).length > 0 ||
      Object.keys(snapshotData.branding ?? {}).length > 0)
  );

  const mode = resolveMode(consumer, hasSnapshotData);
  const warnings: string[] = [...base.warnings];
  const errors: string[] = [];

  let identity = { ...base.identity };
  let hq = { ...base.hq };
  let legalEntity = { ...base.legalEntity };
  let bank = { ...base.bank };
  let branding = { ...base.branding };

  let sourceMap: EffectiveCompanyContextSourceMap = {
    identity: "tenant_default",
    hq: "tenant_default",
    legalEntity: "tenant_default",
    bank: "tenant_default",
    branding: "tenant_default",
  };

  if (disallowedOverrideFields.length > 0) {
    warnings.push(WARNING_KEYS.disallowedOverrideField);
  }

  if (isSnapshotRequiredForConsumer(consumer) && !hasSnapshotData) {
    warnings.push(WARNING_KEYS.snapshotMissingButRequired);
  }

  if (legalEntityId) {
    const { data: entity, error } = await supabase
      .from("hr_core_legal_entities")
      .select("id, name, legal_form_code, legal_form_other, registration_no, tax_no, vat_id, commercial_register, eori, business_id, other_tax_id")
      .eq("id", legalEntityId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (error || !entity) {
      warnings.push(WARNING_KEYS.invalidLegalEntityId);
      warnings.push(WARNING_KEYS.fallbackToPrimaryLegalEntity);
    } else {
      legalEntity = {
        id: entity.id,
        name: (entity.name as string) ?? null,
        legalFormCode: (entity.legal_form_code as string) ?? null,
        legalFormOther: (entity.legal_form_other as string) ?? null,
        commercialRegister: (entity.commercial_register as string) ?? null,
        registrationNo: (entity.registration_no as string) ?? null,
        vatId: (entity.vat_id as string) ?? null,
        taxNumber: (entity.tax_no as string) ?? null,
        eori: (entity.eori as string) ?? null,
        businessId: (entity.business_id as string) ?? null,
        otherTaxId: (entity.other_tax_id as string) ?? null,
      };
      sourceMap.legalEntity = "legal_entity_context";
    }
  }

  if (overrideData) {
    const allowed = allowedOverrides as readonly string[];
    if (overrideData.display_name && allowed.includes("display_name")) {
      identity = { ...identity, displayName: overrideData.display_name };
      sourceMap.identity = "override";
    }
    if (overrideData.email && allowed.includes("email")) {
      identity = { ...identity, email: overrideData.email };
      sourceMap.identity = "override";
    }
    if (overrideData.phone && allowed.includes("phone")) {
      identity = { ...identity, phone: overrideData.phone };
      sourceMap.identity = "override";
    }
    if (overrideData.website && allowed.includes("website")) {
      identity = { ...identity, website: overrideData.website };
      sourceMap.identity = "override";
    }
    if (overrideData.sender_block_name && allowed.includes("sender_block_name")) {
      identity = { ...identity, displayName: overrideData.sender_block_name };
      sourceMap.identity = "override";
    }
  }

  const snapshotWillFreezeBank =
    mode === "snapshot" && snapshotHasUsableBank(snapshotData?.bank as Partial<CompanyDefaultsBank> | undefined);
  const canUseBankOverride = allowedOverrides.includes("bank_account_id");
  const explicitBankId = overrideData?.bank_account_id?.trim() || null;

  const requiresCustomerDocCapability = CONSUMERS_REQUIRING_COMPANY_BANK.includes(consumer);

  /** CBNV-06: Aligniert mit company-bank-purpose-matrix (customer_documents → can_use_for_customer_documents). */
  async function checkAccountAllowedForCustomerDocs(accountId: string): Promise<boolean> {
    const cap = await getEffectiveCapabilitiesForAccount(supabase, accountId);
    if (!cap) return true;
    return cap.canUseForCustomerDocuments;
  }

  if (canUseBankOverride && explicitBankId) {
    const acc = await getCompanyBankAccountById(supabase, tenantId, explicitBankId);
    if (acc && acc.isActive) {
      const allowed = requiresCustomerDocCapability
        ? await checkAccountAllowedForCustomerDocs(acc.id)
        : true;
      if (allowed) {
        bank = defaultsBankFromResolution(acc, "explicit");
        sourceMap.bank = "override";
      } else if (requiresCustomerDocCapability) {
        errors.push(ERROR_KEYS.bankAccountNotAllowedForCustomerDocuments);
      }
    } else if (requiresCustomerDocCapability) {
      errors.push(ERROR_KEYS.bankResolverMissing);
    }
  } else if (!snapshotWillFreezeBank && CONSUMERS_REQUIRING_COMPANY_BANK.includes(consumer)) {
    const resolved = await resolveBestCompanyBankAccountForContext(supabase, {
      tenantId,
      explicitBankAccountId: null,
      legalEntityId: legalEntity.id ?? null,
      locationId: locationId ?? null,
    });
    if (resolved.ok) {
      const allowed = await checkAccountAllowedForCustomerDocs(resolved.account.id);
      if (allowed) {
        bank = defaultsBankFromResolution(resolved.account, resolved.sourceLevel);
        sourceMap.bank = "tenant_default";
      } else {
        errors.push(ERROR_KEYS.bankAccountNotAllowedForCustomerDocuments);
      }
    } else {
      errors.push(ERROR_KEYS.bankResolverMissing);
    }
  }

  if (snapshotData && hasSnapshotData && mode === "snapshot") {
    if (snapshotData.identity) {
      identity = mergeWithOverrides(
        identity,
        snapshotData.identity as Partial<CompanyDefaultsIdentity>,
        ["companyName", "displayName", "email", "phone", "website", "defaultLocale"]
      );
      sourceMap.identity = "snapshot";
    }
    if (snapshotData.hq) {
      hq = mergeWithOverrides(
        hq,
        snapshotData.hq as Partial<CompanyDefaultsHq>,
        ["countryCode", "postalCode", "city", "street", "houseNo", "locationCode"]
      );
      sourceMap.hq = "snapshot";
    }
    if (snapshotData.legalEntity) {
      legalEntity = mergeWithOverrides(
        legalEntity,
        snapshotData.legalEntity as Partial<CompanyDefaultsLegalEntity>,
        ["id", "name", "legalFormCode", "legalFormOther", "commercialRegister", "vatId", "taxNumber", "eori", "businessId", "otherTaxId"]
      );
      sourceMap.legalEntity = "snapshot";
    }
    if (snapshotData.bank) {
      const snapBank = snapshotData.bank as Partial<CompanyDefaultsBank>;
      const { correspondent: liveCorrespondent, ...bankScalars } = bank;
      const merged = mergeWithOverrides(bankScalars, snapBank, [
        "id",
        "accountHolder",
        "iban",
        "bic",
        "bankName",
        "currencyCode",
        "accountLabel",
        "scope",
        "countryCode",
        "accountPurpose",
        "selectionSourceLevel",
      ]);
      bank = {
        ...merged,
        correspondent:
          snapBank.correspondent !== undefined ? snapBank.correspondent : liveCorrespondent,
      };
      sourceMap.bank = "snapshot";
    }
    if (snapshotData.branding) {
      branding = mergeBrandingWithOverrides(branding, snapshotData.branding);
      sourceMap.branding = "snapshot";
    }
  }

  if (
    CONSUMERS_REQUIRING_COMPANY_BANK.includes(consumer) &&
    !bank.iban?.trim() &&
    !bank.bankName?.trim() &&
    !errors.includes(ERROR_KEYS.bankResolverMissing)
  ) {
    errors.push(ERROR_KEYS.bankResolverMissing);
  }

  if (consumer === "invoice_pdf" && !base.completeness.hasBank) {
    errors.push(ERROR_KEYS.missingBankForInvoice);
  }

  return {
    identity,
    hq,
    legalEntity,
    bank,
    branding,
    mode,
    warnings,
    errors,
    sourceMap,
  };
}

/**
 * Convenience: resolves effective context and returns it.
 * Alias for getEffectiveCompanyContext for clearer call-site semantics.
 */
export async function resolveEffectiveCompanyContext(
  input: EffectiveCompanyContextInput
): Promise<EffectiveCompanyContextResult> {
  return getEffectiveCompanyContext(input);
}

/**
 * UIR-04: Extract bank data for EffectiveBankAccountCard from getEffectiveCompanyContext result.
 * Returns null when bank is unresolved (no usable iban/bankName).
 */
export function toEffectiveBankCardData(
  ctx: EffectiveCompanyContextResult
): {
  accountLabel: string;
  accountHolder: string;
  iban: string;
  bic: string | null;
  bankName: string;
  scope: CompanyBankAccountScope;
  selectionSourceLevel: Exclude<CompanyBankSelectionSourceLevel, "missing">;
} | null {
  const bank = ctx.bank;
  const hasBank = !!(bank.iban?.trim() || bank.bankName?.trim());
  if (!hasBank) return null;
  const scope =
    bank.scope === "company" || bank.scope === "legal_entity" || bank.scope === "location"
      ? bank.scope
      : "company";
  const level = bank.selectionSourceLevel;
  const validLevel =
    level && level !== "missing"
      ? level
      : ("company_primary" as Exclude<CompanyBankSelectionSourceLevel, "missing">);
  return {
    accountLabel: bank.accountLabel ?? bank.bankName ?? "—",
    accountHolder: bank.accountHolder ?? "—",
    iban: bank.iban ?? "",
    bic: bank.bic ?? null,
    bankName: bank.bankName ?? "—",
    scope,
    selectionSourceLevel: validLevel,
  };
}
