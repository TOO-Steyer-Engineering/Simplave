/**
 * CB-04 / CB-05: Mapper, Listen, Primärkonten, kontextbasierte Auflösung.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  COMPANY_BANK_NOT_FOUND_CODE,
  type CompanyBankAccount,
  type CompanyBankAccountScope,
  type CompanyBankResolutionResult,
  type CompanyBankSelectionContext,
  type CompanyBankSelectionResult,
  type CompanyBankSelectionSourceLevel,
  COMPANY_BANK_RESOLUTION_PRIORITY_ORDER,
} from "./company-bank-account-types";

export { COMPANY_BANK_RESOLUTION_PRIORITY_ORDER };

type BankRow = {
  id: string;
  tenant_id: string;
  legal_entity_id: string | null;
  location_id: string | null;
  code: string | null;
  account_label: string;
  account_holder: string;
  bank_name: string;
  iban: string;
  bic: string | null;
  currency_code: string;
  country_code: string | null;
  account_purpose: string | null;
  is_active: boolean;
  is_primary_company: boolean;
  is_primary_legal_entity: boolean;
  is_primary_location: boolean;
  sort_order: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function resolveCompanyBankAccountScope(record: Pick<BankRow, "legal_entity_id" | "location_id">): CompanyBankAccountScope {
  if (record.location_id) return "location";
  if (record.legal_entity_id) return "legal_entity";
  return "company";
}

export function mapRowToCompanyBankAccount(row: BankRow): CompanyBankAccount {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    legalEntityId: row.legal_entity_id,
    locationId: row.location_id,
    code: row.code,
    accountLabel: row.account_label,
    accountHolder: row.account_holder,
    bankName: row.bank_name,
    iban: row.iban,
    bic: row.bic,
    currencyCode: row.currency_code,
    countryCode: row.country_code,
    accountPurpose: row.account_purpose,
    isActive: row.is_active,
    isPrimaryCompany: row.is_primary_company,
    isPrimaryLegalEntity: row.is_primary_legal_entity,
    isPrimaryLocation: row.is_primary_location,
    sortOrder: row.sort_order,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    scope: resolveCompanyBankAccountScope(row),
  };
}

export async function listCompanyBankAccountsForTenant(
  supabase: SupabaseClient,
  tenantId: string
): Promise<CompanyBankAccount[]> {
  const { data, error } = await supabase
    .from("company_bank_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("sort_order", { ascending: true })
    .order("account_label", { ascending: true });

  if (error) throw new Error(error.message);
  return (data as BankRow[]).map(mapRowToCompanyBankAccount);
}

export async function getCompanyBankAccountById(
  supabase: SupabaseClient,
  tenantId: string,
  id: string
): Promise<CompanyBankAccount | null> {
  const { data, error } = await supabase
    .from("company_bank_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRowToCompanyBankAccount(data as BankRow);
}

export async function getPrimaryCompanyBankAccount(
  supabase: SupabaseClient,
  tenantId: string
): Promise<CompanyBankAccount | null> {
  const { data, error } = await supabase
    .from("company_bank_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .eq("is_primary_company", true)
    .is("legal_entity_id", null)
    .is("location_id", null)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRowToCompanyBankAccount(data as BankRow);
}

export async function getPrimaryLegalEntityBankAccount(
  supabase: SupabaseClient,
  tenantId: string,
  legalEntityId: string
): Promise<CompanyBankAccount | null> {
  const { data, error } = await supabase
    .from("company_bank_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .eq("is_primary_legal_entity", true)
    .eq("legal_entity_id", legalEntityId)
    .is("location_id", null)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRowToCompanyBankAccount(data as BankRow);
}

export async function getPrimaryLocationBankAccount(
  supabase: SupabaseClient,
  tenantId: string,
  locationId: string
): Promise<CompanyBankAccount | null> {
  const { data, error } = await supabase
    .from("company_bank_accounts")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .eq("is_primary_location", true)
    .eq("location_id", locationId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapRowToCompanyBankAccount(data as BankRow);
}

/**
 * CB-05: Feste Prioritätsregel, kein implizites Raten.
 * Rückgabe enthält immer `sourceLevel`; bei Fehlen maschinenlesbarer Code.
 */
export async function resolveBestCompanyBankAccountForContext(
  supabase: SupabaseClient,
  ctx: CompanyBankSelectionContext
): Promise<CompanyBankSelectionResult> {
  const { tenantId, explicitBankAccountId, legalEntityId, locationId } = ctx;

  if (explicitBankAccountId) {
    const acc = await getCompanyBankAccountById(supabase, tenantId, explicitBankAccountId);
    if (acc && acc.isActive) {
      return { ok: true, account: acc, sourceLevel: "explicit" };
    }
    return { ok: false, code: COMPANY_BANK_NOT_FOUND_CODE, sourceLevel: "missing" };
  }

  if (locationId) {
    const loc = await getPrimaryLocationBankAccount(supabase, tenantId, locationId);
    if (loc) {
      return { ok: true, account: loc, sourceLevel: "location_primary" };
    }
  }

  if (legalEntityId) {
    const le = await getPrimaryLegalEntityBankAccount(supabase, tenantId, legalEntityId);
    if (le) {
      return { ok: true, account: le, sourceLevel: "legal_entity_primary" };
    }
  }

  const company = await getPrimaryCompanyBankAccount(supabase, tenantId);
  if (company) {
    return { ok: true, account: company, sourceLevel: "company_primary" };
  }

  return { ok: false, code: COMPANY_BANK_NOT_FOUND_CODE, sourceLevel: "missing" };
}

/**
 * CB-13: Setup-Task „Bankkonto Minimum“ – explizite Definition.
 * Erfüllt, wenn mindestens ein aktives company-wide Primärkonto existiert
 * ODER mindestens ein aktives Primärkonto für einen Rechtsträger ODER für einen Standort.
 */
export async function isCompanyBankWizardMinimumSatisfied(
  supabase: SupabaseClient,
  tenantId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("company_bank_accounts")
    .select("is_primary_company, is_primary_legal_entity, is_primary_location, legal_entity_id, location_id")
    .eq("tenant_id", tenantId)
    .eq("is_active", true);

  if (error || !data?.length) return false;

  return data.some((r) => {
    const row = r as Pick<
      BankRow,
      "is_primary_company" | "is_primary_legal_entity" | "is_primary_location" | "legal_entity_id" | "location_id"
    >;
    if (row.is_primary_company && row.legal_entity_id == null && row.location_id == null) return true;
    if (row.is_primary_legal_entity && row.location_id == null && row.legal_entity_id != null) return true;
    if (row.is_primary_location && row.location_id != null) return true;
    return false;
  });
}

/**
 * TDS-01: Convert successful resolution to canonical CompanyBankResolutionResult.
 */
export function toCompanyBankResolutionResult(
  account: CompanyBankAccount,
  sourceLevel: Exclude<CompanyBankSelectionSourceLevel, "missing">
): CompanyBankResolutionResult {
  const isPrimary =
    account.isPrimaryCompany || account.isPrimaryLegalEntity || account.isPrimaryLocation;
  return {
    accountId: account.id,
    accountLabel: account.accountLabel,
    accountHolder: account.accountHolder,
    iban: account.iban,
    bic: account.bic,
    bankName: account.bankName,
    countryCode: account.countryCode,
    currencyCode: account.currencyCode,
    scope: account.scope,
    selectionSourceLevel: sourceLevel,
    locationId: account.locationId,
    legalEntityId: account.legalEntityId,
    isPrimary,
    isActive: account.isActive,
  };
}

export function companyBankAccountToDefaultsBankShape(
  account: CompanyBankAccount,
  selectionSourceLevel: CompanyBankSelectionSourceLevel
): {
  id: string;
  accountHolder: string;
  iban: string;
  bic: string | null;
  bankName: string;
  currencyCode: string;
  accountLabel: string | null;
  scope: CompanyBankAccountScope;
  countryCode: string | null;
  accountPurpose: string | null;
  selectionSourceLevel: CompanyBankSelectionSourceLevel;
} {
  return {
    id: account.id,
    accountHolder: account.accountHolder,
    iban: account.iban,
    bic: account.bic,
    bankName: account.bankName,
    currencyCode: account.currencyCode,
    accountLabel: account.accountLabel,
    scope: account.scope,
    countryCode: account.countryCode,
    accountPurpose: account.accountPurpose,
    selectionSourceLevel,
  };
}
