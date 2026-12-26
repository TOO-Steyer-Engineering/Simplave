/**
 * CBH-02: Central usage-analysis helper for company_bank_accounts.
 * Returns where a given account is referenced: branding, templates, invoices, offers.
 * Also indicates primary status and whether deactivation would leave scope without coverage.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type CompanyBankAccountUsage = {
  accountId: string;
  brandingCount: number;
  templatesCount: number;
  invoicesCount: number;
  offersCount: number;
  totalDirectReferences: number;
  isResolvedPrimaryForScope: boolean;
  wouldLeaveScopeWithoutPrimary: boolean;
  canDelete: boolean;
  canDeactivate: boolean;
};

/**
 * Analyzes usage of a company bank account across reference sources.
 */
export async function getCompanyBankAccountUsage(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string,
  context: {
    isPrimaryCompany: boolean;
    isPrimaryLegalEntity: boolean;
    isPrimaryLocation: boolean;
    isActive: boolean;
    legalEntityId: string | null;
    locationId: string | null;
  }
): Promise<CompanyBankAccountUsage> {
  const [brandingRes, templatesRes, invoicesRes, offersRes, otherPrimariesRes] = await Promise.all([
    supabase.schema("core").from("company_branding").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("bank_account_id", accountId),
    supabase.schema("templates_core").from("template_definitions").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("bank_account_id", accountId),
    supabase.from("finance_invoices").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("bank_account_id", accountId),
    supabase.schema("finance").from("offers").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("bank_account_id", accountId),
    countOtherActivePrimariesInScope(supabase, tenantId, accountId, context),
  ]);

  const brandingCount = brandingRes.count ?? 0;
  const templatesCount = templatesRes.count ?? 0;
  const invoicesCount = invoicesRes.count ?? 0;
  const offersCount = offersRes.count ?? 0;

  const totalDirectReferences = brandingCount + templatesCount + invoicesCount + offersCount;
  const isResolvedPrimary =
    (context.isPrimaryCompany && context.isActive) ||
    (context.isPrimaryLegalEntity && context.isActive) ||
    (context.isPrimaryLocation && context.isActive);
  const otherPrimariesCount = otherPrimariesRes;

  const wouldLeaveScopeWithoutPrimary =
    isResolvedPrimary && context.isActive && otherPrimariesCount === 0;

  const canDelete = totalDirectReferences === 0 && !isResolvedPrimary;
  const canDeactivate = !wouldLeaveScopeWithoutPrimary;

  return {
    accountId,
    brandingCount,
    templatesCount,
    invoicesCount,
    offersCount,
    totalDirectReferences,
    isResolvedPrimaryForScope: isResolvedPrimary,
    wouldLeaveScopeWithoutPrimary,
    canDelete,
    canDeactivate,
  };
}

async function countOtherActivePrimariesInScope(
  supabase: SupabaseClient,
  tenantId: string,
  excludeAccountId: string,
  context: {
    isPrimaryCompany: boolean;
    isPrimaryLegalEntity: boolean;
    isPrimaryLocation: boolean;
    legalEntityId: string | null;
    locationId: string | null;
  }
): Promise<number> {
  let query = supabase
    .from("company_bank_accounts")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .neq("id", excludeAccountId);

  if (context.isPrimaryCompany) {
    query = query.is("legal_entity_id", null).is("location_id", null).eq("is_primary_company", true);
  } else if (context.isPrimaryLegalEntity && context.legalEntityId) {
    query = query.eq("legal_entity_id", context.legalEntityId).is("location_id", null).eq("is_primary_legal_entity", true);
  } else if (context.isPrimaryLocation && context.locationId) {
    query = query.eq("location_id", context.locationId).eq("is_primary_location", true);
  } else {
    return 0;
  }

  const { count } = await query;
  return count ?? 0;
}

export type UsageSummary = {
  accountId: string;
  brandingCount: number;
  templatesCount: number;
  invoicesCount: number;
  offersCount: number;
  totalDirectReferences: number;
  canDelete: boolean;
  canDeactivate: boolean;
};

/**
 * Batch-fetch usage summaries for multiple accounts (for UI).
 */
export async function getUsageSummariesForAccounts(
  supabase: SupabaseClient,
  tenantId: string,
  accounts: Array<{
    id: string;
    isPrimaryCompany: boolean;
    isPrimaryLegalEntity: boolean;
    isPrimaryLocation: boolean;
    isActive: boolean;
    legalEntityId: string | null;
    locationId: string | null;
  }>
): Promise<Map<string, UsageSummary>> {
  const result = new Map<string, UsageSummary>();
  await Promise.all(
    accounts.map(async (acc) => {
      const usage = await getCompanyBankAccountUsage(supabase, tenantId, acc.id, {
        isPrimaryCompany: acc.isPrimaryCompany,
        isPrimaryLegalEntity: acc.isPrimaryLegalEntity,
        isPrimaryLocation: acc.isPrimaryLocation,
        isActive: acc.isActive,
        legalEntityId: acc.legalEntityId,
        locationId: acc.locationId,
      });
      result.set(acc.id, {
        accountId: acc.id,
        brandingCount: usage.brandingCount,
        templatesCount: usage.templatesCount,
        invoicesCount: usage.invoicesCount,
        offersCount: usage.offersCount,
        totalDirectReferences: usage.totalDirectReferences,
        canDelete: usage.canDelete,
        canDeactivate: usage.canDeactivate,
      });
    })
  );
  return result;
}
