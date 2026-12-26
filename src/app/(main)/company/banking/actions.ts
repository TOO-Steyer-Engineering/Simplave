"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { getTenantContext } from "@/lib/getTenantContext";
import {
  getCompanyBankAccountById,
  listCompanyBankAccountsForTenant,
} from "@/lib/company/company-banking";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";
import {
  getUsageTraceabilityForAccounts,
  getCompanyBankAccountUsageTraceability,
} from "@/lib/company/company-bank-usage";
import {
  COMPANY_BANK_ERROR_KEYS,
  evaluateCapabilityConflictForDelete,
  evaluateCapabilityConflictForDeactivate,
  evaluateCapabilityConflictForCapabilityUpdate,
  evaluateApprovedOrSubmittedRunsBlockAccountChange,
  evaluateGovernancePendingRunsBlockAccountChange,
  evaluateReconciliationActiveRunsBlockAccountChange,
  evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange,
} from "@/lib/company/company-bank-guards";
import {
  evaluateDropReadiness,
  type CompanyBankDropReadinessResult,
} from "@/lib/company/company-bank-drop-readiness";
import { normalizeAndValidateBic, normalizeAndValidateIban } from "@/lib/validation/bank";
import { Routes } from "@/lib/routes";
import {
  getCapabilitiesMapForAccounts,
  getCapabilitiesForBankAccount,
  upsertCapabilities,
  getDefaultCapabilities,
} from "@/lib/company/company-bank-capabilities";
import type { CompanyBankAccountCapabilities } from "@/lib/company/company-bank-capabilities-types";
import { computeReadinessForAccount, type CompanyBankReadinessResult } from "@/lib/company/company-bank-readiness";
import {
  parseCorrespondentInputs,
  type CompanyBankCorrespondent,
  type CompanyBankCorrespondentInput,
} from "@/lib/company/company-bank-correspondent";
import {
  listCorrespondentsForTenant,
  replaceCorrespondentsForAccount,
} from "@/lib/company/company-bank-correspondent.server";
import { detachHistoricalBankReferences } from "@/lib/company/company-bank-history-adjust.server";

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export type CompanyBankAccountDTO = CompanyBankAccount;

export type BankingScopeForm = "company" | "legal_entity" | "location";

/** BCDR-04: Status für Banking-Statuspanel */
export type BankingStatus = "ok" | "warning_no_company_primary" | "warning_review_open" | "warning_inactive_only" | "error_no_resolvable";

export type BankingStatusPayload = {
  status: BankingStatus;
  hasCompanyPrimary: boolean;
  activeCount: number;
  inactiveOnly: boolean;
  reviewOpenCount: number;
  ctaLabel?: string;
};

/** CBUT-04: Usage with live vs snapshot split. */
export type UsageSummaryMap = Record<
  string,
  {
    liveDirectCount: number;
    snapshotFrozenCount: number;
    totalCount: number;
    canDelete: boolean;
    canDeactivate: boolean;
    deleteBlockerReason: "none" | "live_only" | "snapshot_only" | "mixed" | "primary";
    deactivateBlockerReason: "none" | "last_primary";
    buckets: {
      brandingLive: number;
      templateLive: number;
      invoiceLive: number;
      offerLive: number;
      invoiceSnapshot: number;
      offerSnapshot: number;
      vendorPaymentRunsLive: number;
      vendorPaymentRunsSnapshot: number;
      vendorPaymentRunsExecutionTracked: number;
      vendorPaymentRunsApprovedOrSubmitted: number;
      vendorPaymentRunsFinalized: number;
      vendorPaymentRunsNonFinalized: number;
      vendorPaymentRunExportsLive: number;
      vendorPaymentRunExportsSnapshot: number;
      vendorPaymentRunExportsApproved: number;
    };
  }
>;

export async function loadCompanyBankingData(): Promise<{
  accounts: CompanyBankAccountDTO[];
  legalEntities: { id: string; name: string }[];
  locations: { id: string; name: string; legal_entity_id: string | null }[];
  bankingStatus: BankingStatusPayload;
  usageSummaries?: UsageSummaryMap;
  capabilitiesMap?: Record<string, CompanyBankAccountCapabilities>;
  readinessMap?: Record<string, CompanyBankReadinessResult>;
  correspondentsByAccountId: Record<string, CompanyBankCorrespondent[]>;
  error?: string;
}> {
  const supabase = await createClient();
  const { profile } = await getTenantContext();
  const tenantId = profile.tenant_id;

  const [accounts, leRes, locRes, reviewRes] = await Promise.all([
    listCompanyBankAccountsForTenant(supabase, tenantId),
    supabase.from("hr_core_legal_entities").select("id, name").eq("tenant_id", tenantId).order("name"),
    supabase.from("locations").select("id, name, legal_entity_id").eq("tenant_id", tenantId).order("name"),
    supabase.from("company_bank_migration_review").select("id").eq("tenant_id", tenantId).eq("review_status", "open"),
  ]);

  if (leRes.error) {
    return {
      accounts: [],
      legalEntities: [],
      locations: [],
      bankingStatus: { status: "error_no_resolvable", hasCompanyPrimary: false, activeCount: 0, inactiveOnly: true, reviewOpenCount: 0 },
      correspondentsByAccountId: {},
      error: leRes.error.message,
    };
  }
  if (locRes.error) {
    return {
      accounts: [],
      legalEntities: [],
      locations: [],
      bankingStatus: { status: "error_no_resolvable", hasCompanyPrimary: false, activeCount: 0, inactiveOnly: true, reviewOpenCount: 0 },
      correspondentsByAccountId: {},
      error: locRes.error.message,
    };
  }

  const hasCompanyPrimary = accounts.some(
    (a) => a.scope === "company" && a.isActive && a.isPrimaryCompany
  );
  const activeCount = accounts.filter((a) => a.isActive).length;
  const inactiveOnly = activeCount === 0 && accounts.length > 0;
  const reviewOpenCount = reviewRes.error ? 0 : (reviewRes.data?.length ?? 0);

  let status: BankingStatus = "ok";
  if (hasCompanyPrimary && reviewOpenCount === 0 && !inactiveOnly) {
    status = "ok";
  } else if (reviewOpenCount > 0) {
    status = "warning_review_open";
  } else if (inactiveOnly) {
    status = "warning_inactive_only";
  } else if (activeCount > 0 && !hasCompanyPrimary) {
    status = "warning_no_company_primary";
  } else if (!hasCompanyPrimary && activeCount === 0) {
    status = "error_no_resolvable";
  }

  let capabilitiesMap: Record<string, CompanyBankAccountCapabilities> = {};
  try {
    const capMap = await getCapabilitiesMapForAccounts(supabase, accounts.map((a) => a.id));
    capabilitiesMap = Object.fromEntries(capMap);
  } catch {
    // Non-fatal: capabilities optional for initial load
  }

  const readinessMap: Record<string, CompanyBankReadinessResult> = {};
  for (const acc of accounts) {
    const cap = capabilitiesMap[acc.id] ?? null;
    readinessMap[acc.id] = computeReadinessForAccount(acc, cap);
  }

  const usageSummaries: UsageSummaryMap = {};
  try {
    const summaries = await getUsageTraceabilityForAccounts(
      supabase,
      tenantId,
      accounts.map((a) => ({
        id: a.id,
        isPrimaryCompany: a.isPrimaryCompany,
        isPrimaryLegalEntity: a.isPrimaryLegalEntity,
        isPrimaryLocation: a.isPrimaryLocation,
        isActive: a.isActive,
        legalEntityId: a.legalEntityId,
        locationId: a.locationId,
      }))
    );
    for (const [id, u] of summaries) {
      usageSummaries[id] = {
        liveDirectCount: u.liveDirectCount,
        snapshotFrozenCount: u.snapshotFrozenCount,
        totalCount: u.totalCount,
        canDelete: u.canDelete,
        canDeactivate: u.canDeactivate,
        deleteBlockerReason: u.deleteBlockerReason,
        deactivateBlockerReason: u.deactivateBlockerReason,
        buckets: u.buckets,
      };
    }
  } catch {
    // Non-fatal: usage summaries optional for initial load
  }

  const correspondents = await listCorrespondentsForTenant(supabase, tenantId);
  const correspondentsByAccountId: Record<string, CompanyBankCorrespondent[]> = {};
  for (const c of correspondents) {
    const list = correspondentsByAccountId[c.bankAccountId] ?? [];
    list.push(c);
    correspondentsByAccountId[c.bankAccountId] = list;
  }

  return {
    accounts,
    legalEntities: (leRes.data ?? []) as { id: string; name: string }[],
    locations: (locRes.data ?? []) as { id: string; name: string; legal_entity_id: string | null }[],
    bankingStatus: {
      status,
      hasCompanyPrimary,
      activeCount,
      inactiveOnly,
      reviewOpenCount,
    },
    usageSummaries: Object.keys(usageSummaries).length > 0 ? usageSummaries : undefined,
    capabilitiesMap: Object.keys(capabilitiesMap).length > 0 ? capabilitiesMap : undefined,
    readinessMap: Object.keys(readinessMap).length > 0 ? readinessMap : undefined,
    correspondentsByAccountId,
  };
}

/** PLDG-03: Drop-Readiness-Report für physischen Legacy-Drop. */
export async function loadDropReadinessReport(): Promise<{
  result: CompanyBankDropReadinessResult;
  error?: string;
}> {
  let reviewsOpenCount = 0;
  let tenantsWithoutPrimaryCount = 0;
  let orphanBankAccountCount = 0;
  let hasInactivePrimaryConflict = false;

  try {
    const supabase = await createClient();
    const { profile } = await getTenantContext();
    const tenantId = profile.tenant_id;

    const [reviewRes, accountsRes] = await Promise.all([
      supabase
        .from("company_bank_migration_review")
        .select("id")
        .eq("tenant_id", tenantId)
        .in("review_status", ["open"]),
      supabase
        .from("company_bank_accounts")
        .select("id, is_primary_company, is_primary_legal_entity, is_primary_location, is_active, legal_entity_id, location_id")
        .eq("tenant_id", tenantId),
    ]);

    reviewsOpenCount = reviewRes.error ? 0 : (reviewRes.data?.length ?? 0);

    const accounts = (accountsRes.data ?? []) as {
      id: string;
      is_primary_company: boolean;
      is_primary_legal_entity: boolean;
      is_primary_location: boolean;
      is_active: boolean;
      legal_entity_id: string | null;
      location_id: string | null;
    }[];
    const hasCompanyPrimary = accounts.some(
      (a) => a.is_primary_company === true && a.is_active === true
    );
    if (!hasCompanyPrimary) tenantsWithoutPrimaryCount = 1;

    hasInactivePrimaryConflict = accounts.some(
      (a) => (a.is_primary_company || a.is_primary_legal_entity || a.is_primary_location) && !a.is_active
    );
  } catch (e) {
    return {
      result: evaluateDropReadiness({
        reviewsOpenCount: 0,
        tenantsWithoutPrimaryCount: 0,
        hasLegacyRuntimeUsage: false,
        hasBootstrapDependencyBlockingDrop: false,
        hasInactivePrimaryConflict: false,
        orphanBankAccountCount: 0,
      }),
      error: e instanceof Error ? e.message : String(e),
    };
  }

  const root = process.cwd?.() ?? "";
  const filePaths = [
    join(root, "src/lib/company/defaults.ts"),
    join(root, "src/lib/company/effective-context.ts"),
    join(root, "src/lib/company/snapshot.ts"),
    join(root, "src/lib/company/document-chain.ts"),
    join(root, "src/app/(main)/company/profile/actions.ts"),
    join(root, "src/app/(main)/company/legal-entities/CompanyLegalEntitiesClient.tsx"),
  ];
  const fileContentByPath = new Map<string, string>();
  for (const p of filePaths) {
    if (existsSync(p)) fileContentByPath.set(p, readFileSync(p, "utf8"));
  }

  const result = evaluateDropReadiness({
    reviewsOpenCount,
    tenantsWithoutPrimaryCount,
    hasLegacyRuntimeUsage: false,
    hasBootstrapDependencyBlockingDrop: false,
    hasInactivePrimaryConflict,
    orphanBankAccountCount,
    fileContentByPath: fileContentByPath.size > 0 ? fileContentByPath : undefined,
  });

  return { result };
}

async function demoteCompanyPrimaries(supabase: SupabaseClient, tenantId: string) {
  const { error } = await supabase
    .from("company_bank_accounts")
    .update({ is_primary_company: false })
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .is("legal_entity_id", null)
    .is("location_id", null);
  if (error) throw new Error(error.message);
}

async function demoteLegalEntityPrimaries(
  supabase: SupabaseClient,
  tenantId: string,
  legalEntityId: string
) {
  const { error } = await supabase
    .from("company_bank_accounts")
    .update({ is_primary_legal_entity: false })
    .eq("tenant_id", tenantId)
    .eq("legal_entity_id", legalEntityId)
    .is("location_id", null)
    .eq("is_active", true);
  if (error) throw new Error(error.message);
}

async function demoteLocationPrimaries(
  supabase: SupabaseClient,
  tenantId: string,
  locationId: string
) {
  const { error } = await supabase
    .from("company_bank_accounts")
    .update({ is_primary_location: false })
    .eq("tenant_id", tenantId)
    .eq("location_id", locationId)
    .eq("is_active", true);
  if (error) throw new Error(error.message);
}

export type SaveCompanyBankAccountInput = {
  id?: string | null;
  scope: BankingScopeForm;
  legal_entity_id?: string | null;
  location_id?: string | null;
  account_label: string;
  account_holder: string;
  bank_name: string;
  iban: string;
  bic?: string | null;
  currency_code?: string;
  country_code?: string | null;
  account_purpose?: string | null;
  code?: string | null;
  notes?: string | null;
  sort_order?: number;
  is_active?: boolean;
  set_as_primary_for_scope?: boolean;
  /** CBNX-02: Capabilities (optional, upserted when present) */
  capabilities?: {
    can_receive_incoming?: boolean;
    can_send_outgoing?: boolean;
    can_use_for_customer_documents?: boolean;
    can_use_for_vendor_payments?: boolean;
    supports_sepa_credit_transfer?: boolean;
    supports_sepa_direct_debit?: boolean;
    sepa_creditor_id?: string | null;
    export_profile_code?: string | null;
    payment_reference_rule?: string | null;
    remittance_rule?: string | null;
  };
  correspondents?: CompanyBankCorrespondentInput[];
};

export async function saveCompanyBankAccount(
  input: SaveCompanyBankAccountInput
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { profile } = await getTenantContext();
  const tenantId = profile.tenant_id;

  const ibanRes = normalizeAndValidateIban(input.iban);
  if (!ibanRes.ok) return { ok: false, error: ibanRes.error };
  const bicRes = normalizeAndValidateBic(input.bic);
  if (!bicRes.ok) return { ok: false, error: bicRes.error };

  let legalEntityId: string | null = null;
  let locationId: string | null = null;

  if (input.scope === "company") {
    legalEntityId = null;
    locationId = null;
  } else if (input.scope === "legal_entity") {
    if (!input.legal_entity_id?.trim()) return { ok: false, error: "LEGAL_ENTITY_REQUIRED" };
    legalEntityId = input.legal_entity_id.trim();
    locationId = null;
  } else {
    if (!input.location_id?.trim()) return { ok: false, error: "LOCATION_REQUIRED" };
    locationId = input.location_id.trim();
    const { data: loc, error: locErr } = await supabase
      .from("locations")
      .select("legal_entity_id, tenant_id")
      .eq("id", locationId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (locErr || !loc) return { ok: false, error: "LOCATION_NOT_FOUND" };
    legalEntityId = (loc.legal_entity_id as string | null) ?? input.legal_entity_id?.trim() ?? null;
  }

  const currency = (input.currency_code ?? "EUR").trim() || "EUR";
  const isActive = input.is_active !== false;
  const sortOrder = typeof input.sort_order === "number" ? input.sort_order : 100;

  let isPrimaryCompany = false;
  let isPrimaryLegalEntity = false;
  let isPrimaryLocation = false;

  if (input.set_as_primary_for_scope && isActive) {
    if (input.scope === "company") {
      isPrimaryCompany = true;
      await demoteCompanyPrimaries(supabase, tenantId);
    } else if (input.scope === "legal_entity" && legalEntityId) {
      isPrimaryLegalEntity = true;
      await demoteLegalEntityPrimaries(supabase, tenantId, legalEntityId);
    } else if (input.scope === "location" && locationId) {
      isPrimaryLocation = true;
      await demoteLocationPrimaries(supabase, tenantId, locationId);
    }
  }

  const row: Record<string, unknown> = {
    tenant_id: tenantId,
    legal_entity_id: legalEntityId,
    location_id: locationId,
    code: input.code?.trim() || null,
    account_label: input.account_label.trim(),
    account_holder: input.account_holder.trim(),
    bank_name: input.bank_name.trim(),
    iban: ibanRes.iban,
    bic: bicRes.bic,
    currency_code: currency,
    country_code: input.country_code?.trim() || null,
    account_purpose: input.account_purpose?.trim() || null,
    is_active: isActive,
    is_primary_company: isActive ? isPrimaryCompany : false,
    is_primary_legal_entity: isActive ? isPrimaryLegalEntity : false,
    is_primary_location: isActive ? isPrimaryLocation : false,
    sort_order: sortOrder,
    notes: input.notes?.trim() || null,
  };

  let savedId: string;

  if (input.id) {
    savedId = input.id;
    const existing = await getCompanyBankAccountById(supabase, tenantId, input.id);
    if (!existing) return { ok: false, error: "NOT_FOUND" };

    const usage = await getCompanyBankAccountUsageTraceability(supabase, tenantId, input.id, {
      isPrimaryCompany: existing.isPrimaryCompany,
      isPrimaryLegalEntity: existing.isPrimaryLegalEntity,
      isPrimaryLocation: existing.isPrimaryLocation,
      isActive: existing.isActive,
      legalEntityId: existing.legalEntityId,
      locationId: existing.locationId,
    });
    const approvedBlock = evaluateApprovedOrSubmittedRunsBlockAccountChange(usage.buckets.vendorPaymentRunsApprovedOrSubmitted);
    if (approvedBlock) return { ok: false, error: approvedBlock };
    const governancePendingBlock = evaluateGovernancePendingRunsBlockAccountChange(usage.buckets.vendorPaymentRunsWithGovernancePending ?? 0);
    if (governancePendingBlock) return { ok: false, error: governancePendingBlock };
    const reconciliationBlock = evaluateReconciliationActiveRunsBlockAccountChange(usage.buckets.vendorPaymentRunsWithReconciliation);
    if (reconciliationBlock) return { ok: false, error: reconciliationBlock };
    const exceptionsBlock = evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(usage.buckets.vendorPaymentRunsWithFailedOrReturned ?? 0);
    if (exceptionsBlock) return { ok: false, error: exceptionsBlock };

    if (!isActive) {
      row.is_primary_company = false;
      row.is_primary_legal_entity = false;
      row.is_primary_location = false;
    } else if (!input.set_as_primary_for_scope) {
      row.is_primary_company = existing.isPrimaryCompany;
      row.is_primary_legal_entity = existing.isPrimaryLegalEntity;
      row.is_primary_location = existing.isPrimaryLocation;
    } else {
      row.is_primary_company = isPrimaryCompany;
      row.is_primary_legal_entity = isPrimaryLegalEntity;
      row.is_primary_location = isPrimaryLocation;
      if (input.scope === "company") {
        row.is_primary_legal_entity = false;
        row.is_primary_location = false;
      } else if (input.scope === "legal_entity") {
        row.is_primary_company = false;
        row.is_primary_location = false;
      } else {
        row.is_primary_company = false;
        row.is_primary_legal_entity = false;
      }
    }

    const { error } = await supabase.from("company_bank_accounts").update(row).eq("id", input.id).eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };

    if (input.capabilities != null) {
      const usage = await getCompanyBankAccountUsageTraceability(supabase, tenantId, input.id, {
        isPrimaryCompany: existing.isPrimaryCompany,
        isPrimaryLegalEntity: existing.isPrimaryLegalEntity,
        isPrimaryLocation: existing.isPrimaryLocation,
        isActive: existing.isActive,
        legalEntityId: existing.legalEntityId,
        locationId: existing.locationId,
      });
      const hasVendorPaymentRunRefs =
        usage.buckets.vendorPaymentRunsLive +
        usage.buckets.vendorPaymentRunsSnapshot +
        usage.buckets.vendorPaymentRunExportsLive +
        usage.buckets.vendorPaymentRunExportsSnapshot >
        0;
      const capConflict = evaluateCapabilityConflictForCapabilityUpdate(
        hasVendorPaymentRunRefs,
        input.capabilities.can_use_for_vendor_payments ?? false,
        input.capabilities.supports_sepa_credit_transfer ?? false,
        input.capabilities.export_profile_code?.trim() ?? null
      );
      if (capConflict) return { ok: false, error: capConflict };
      const capInput: Parameters<typeof upsertCapabilities>[2] = {
        canReceiveIncoming: input.capabilities.can_receive_incoming,
        canSendOutgoing: input.capabilities.can_send_outgoing,
        canUseForCustomerDocuments: input.capabilities.can_use_for_customer_documents,
        canUseForVendorPayments: input.capabilities.can_use_for_vendor_payments,
        supportsSepaCreditTransfer: input.capabilities.supports_sepa_credit_transfer,
        supportsSepaDirectDebit: input.capabilities.supports_sepa_direct_debit,
        sepaCreditorId: input.capabilities.sepa_creditor_id,
        exportProfileCode: input.capabilities.export_profile_code as import("@/lib/company/company-bank-capabilities-types").ExportProfileCode | null | undefined,
        paymentReferenceRule: input.capabilities.payment_reference_rule as import("@/lib/company/company-bank-capabilities-types").PaymentReferenceRule | null | undefined,
        remittanceRule: input.capabilities.remittance_rule as import("@/lib/company/company-bank-capabilities-types").RemittanceRule | null | undefined,
      };
      const capRes = await upsertCapabilities(supabase, input.id, capInput);
      if (!capRes.ok) return capRes;
    }
  } else {
    const insertRow = {
      ...row,
      is_primary_company: isPrimaryCompany,
      is_primary_legal_entity: isPrimaryLegalEntity,
      is_primary_location: isPrimaryLocation,
    };
    if (input.scope === "company") {
      insertRow.is_primary_legal_entity = false;
      insertRow.is_primary_location = false;
    } else if (input.scope === "legal_entity") {
      insertRow.is_primary_company = false;
      insertRow.is_primary_location = false;
    } else {
      insertRow.is_primary_company = false;
      insertRow.is_primary_legal_entity = false;
    }

    const { data: inserted, error } = await supabase
      .from("company_bank_accounts")
      .insert(insertRow)
      .select("id")
      .single();
    if (error) return { ok: false, error: error.message };
    const newId = inserted?.id as string | undefined;
    if (!newId) return { ok: false, error: "INSERT_FAILED" };
    savedId = newId;
    if (input.capabilities != null) {
      const capInput: Parameters<typeof upsertCapabilities>[2] = {
        canReceiveIncoming: input.capabilities.can_receive_incoming,
        canSendOutgoing: input.capabilities.can_send_outgoing,
        canUseForCustomerDocuments: input.capabilities.can_use_for_customer_documents,
        canUseForVendorPayments: input.capabilities.can_use_for_vendor_payments,
        supportsSepaCreditTransfer: input.capabilities.supports_sepa_credit_transfer,
        supportsSepaDirectDebit: input.capabilities.supports_sepa_direct_debit,
        sepaCreditorId: input.capabilities.sepa_creditor_id,
        exportProfileCode: input.capabilities.export_profile_code as import("@/lib/company/company-bank-capabilities-types").ExportProfileCode | null | undefined,
        paymentReferenceRule: input.capabilities.payment_reference_rule as import("@/lib/company/company-bank-capabilities-types").PaymentReferenceRule | null | undefined,
        remittanceRule: input.capabilities.remittance_rule as import("@/lib/company/company-bank-capabilities-types").RemittanceRule | null | undefined,
      };
      const capRes = await upsertCapabilities(supabase, savedId, capInput);
      if (!capRes.ok) return capRes;
    }
  }

  if (input.correspondents !== undefined) {
    const parsed = parseCorrespondentInputs(input.correspondents);
    if (!parsed.ok) return fail(parsed.error);
    const replaced = await replaceCorrespondentsForAccount(supabase, tenantId, savedId, parsed.rows);
    if (!replaced.ok) return { ok: false, error: replaced.error };
  }

  revalidatePath(Routes.company.banking);
  revalidatePath(Routes.company.profile);
  return { ok: true };
}

export async function setCompanyBankAccountActive(input: {
  id: string;
  is_active: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { profile } = await getTenantContext();
  const tenantId = profile.tenant_id;

  const existing = await getCompanyBankAccountById(supabase, tenantId, input.id);
  if (!existing) return { ok: false, error: COMPANY_BANK_ERROR_KEYS.notFound };

  if (!input.is_active) {
    const usage = await getCompanyBankAccountUsageTraceability(supabase, tenantId, input.id, {
      isPrimaryCompany: existing.isPrimaryCompany,
      isPrimaryLegalEntity: existing.isPrimaryLegalEntity,
      isPrimaryLocation: existing.isPrimaryLocation,
      isActive: existing.isActive,
      legalEntityId: existing.legalEntityId,
      locationId: existing.locationId,
    });
    if (!usage.canDeactivate) {
      return { ok: false, error: COMPANY_BANK_ERROR_KEYS.primaryWithoutReplacementCannotDeactivate };
    }
    const approvedBlock = evaluateApprovedOrSubmittedRunsBlockAccountChange(usage.buckets.vendorPaymentRunsApprovedOrSubmitted);
    if (approvedBlock) return { ok: false, error: approvedBlock };
    const governancePendingBlock = evaluateGovernancePendingRunsBlockAccountChange(usage.buckets.vendorPaymentRunsWithGovernancePending ?? 0);
    if (governancePendingBlock) return { ok: false, error: governancePendingBlock };
    const reconciliationBlock = evaluateReconciliationActiveRunsBlockAccountChange(usage.buckets.vendorPaymentRunsWithReconciliation);
    if (reconciliationBlock) return { ok: false, error: reconciliationBlock };
    const exceptionsBlock = evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(usage.buckets.vendorPaymentRunsWithFailedOrReturned ?? 0);
    if (exceptionsBlock) return { ok: false, error: exceptionsBlock };
    const capabilities = await getCapabilitiesForBankAccount(supabase, input.id);
    const readiness: CompanyBankReadinessResult = computeReadinessForAccount(existing, capabilities);
    const historicalOnly = usage.deleteBlockerReason === "snapshot_only" && usage.liveDirectCount === 0;
    const capConflict = historicalOnly
      ? null
      : evaluateCapabilityConflictForDeactivate(capabilities, readiness, usage.totalCount > 0);
    if (capConflict) {
      return { ok: false, error: capConflict };
    }
  }

  const patch: Record<string, unknown> = { is_active: input.is_active };
  if (!input.is_active) {
    patch.is_primary_company = false;
    patch.is_primary_legal_entity = false;
    patch.is_primary_location = false;
  }

  const { error } = await supabase.from("company_bank_accounts").update(patch).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.company.banking);
  revalidatePath(Routes.company.profile);
  return { ok: true };
}

export async function setPrimaryForScope(input: {
  id: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { profile } = await getTenantContext();
  const tenantId = profile.tenant_id;

  const acc = await getCompanyBankAccountById(supabase, tenantId, input.id);
  if (!acc) return { ok: false, error: "NOT_FOUND" };
  if (!acc.isActive) return { ok: false, error: "INACTIVE_ACCOUNT" };

  if (acc.scope === "company") {
    await demoteCompanyPrimaries(supabase, tenantId);
    const { error } = await supabase
      .from("company_bank_accounts")
      .update({
        is_primary_company: true,
        is_primary_legal_entity: false,
        is_primary_location: false,
      })
      .eq("id", input.id)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
  } else if (acc.scope === "legal_entity" && acc.legalEntityId) {
    await demoteLegalEntityPrimaries(supabase, tenantId, acc.legalEntityId);
    const { error } = await supabase
      .from("company_bank_accounts")
      .update({
        is_primary_company: false,
        is_primary_legal_entity: true,
        is_primary_location: false,
      })
      .eq("id", input.id)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
  } else if (acc.scope === "location" && acc.locationId) {
    await demoteLocationPrimaries(supabase, tenantId, acc.locationId);
    const { error } = await supabase
      .from("company_bank_accounts")
      .update({
        is_primary_company: false,
        is_primary_legal_entity: false,
        is_primary_location: true,
      })
      .eq("id", input.id)
      .eq("tenant_id", tenantId);
    if (error) return { ok: false, error: error.message };
  } else {
    return { ok: false, error: "INVALID_SCOPE" };
  }

  revalidatePath(Routes.company.banking);
  revalidatePath(Routes.company.profile);
  return { ok: true };
}

export async function deleteCompanyBankAccount(input: {
  id: string;
  /** Nur bei reiner Historie: Live-Bezug in Snapshots lösen, Zahlungsdaten bleiben. */
  adjustHistoricalReferences?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { profile } = await getTenantContext();
  const tenantId = profile.tenant_id;

  const acc = await getCompanyBankAccountById(supabase, tenantId, input.id);
  if (!acc) return { ok: false, error: COMPANY_BANK_ERROR_KEYS.notFound };
  if (acc.isPrimaryCompany || acc.isPrimaryLegalEntity || acc.isPrimaryLocation) {
    return { ok: false, error: COMPANY_BANK_ERROR_KEYS.primaryDeleteForbidden };
  }

  const usage = await getCompanyBankAccountUsageTraceability(supabase, tenantId, input.id, {
    isPrimaryCompany: acc.isPrimaryCompany,
    isPrimaryLegalEntity: acc.isPrimaryLegalEntity,
    isPrimaryLocation: acc.isPrimaryLocation,
    isActive: acc.isActive,
    legalEntityId: acc.legalEntityId,
    locationId: acc.locationId,
  });
  const historyAdjust =
    input.adjustHistoricalReferences === true &&
    usage.deleteBlockerReason === "snapshot_only" &&
    usage.snapshotFrozenCount > 0 &&
    usage.buckets.vendorPaymentRunsLive === 0 &&
    usage.buckets.vendorPaymentRunsSnapshot === 0 &&
    (usage.buckets.vendorPaymentRunsApprovedOrSubmitted ?? 0) === 0 &&
    usage.buckets.vendorPaymentRunExportsLive === 0 &&
    usage.buckets.vendorPaymentRunExportsSnapshot === 0;

  if (!usage.canDelete && !historyAdjust) {
    const key =
      usage.deleteBlockerReason === "live_only"
        ? COMPANY_BANK_ERROR_KEYS.referencedCannotDeleteLive
        : usage.deleteBlockerReason === "snapshot_only"
          ? COMPANY_BANK_ERROR_KEYS.referencedCannotDeleteSnapshot
          : usage.deleteBlockerReason === "mixed"
            ? COMPANY_BANK_ERROR_KEYS.referencedCannotDeleteMixed
            : usage.deleteBlockerReason === "primary"
              ? COMPANY_BANK_ERROR_KEYS.primaryDeleteForbidden
              : COMPANY_BANK_ERROR_KEYS.referencedCannotDelete;
    return { ok: false, error: key };
  }

  const approvedBlock = evaluateApprovedOrSubmittedRunsBlockAccountChange(usage.buckets.vendorPaymentRunsApprovedOrSubmitted);
  if (approvedBlock) return { ok: false, error: approvedBlock };
  const governancePendingBlock = evaluateGovernancePendingRunsBlockAccountChange(usage.buckets.vendorPaymentRunsWithGovernancePending ?? 0);
  if (governancePendingBlock) return { ok: false, error: governancePendingBlock };
  const reconciliationBlock = evaluateReconciliationActiveRunsBlockAccountChange(usage.buckets.vendorPaymentRunsWithReconciliation);
  if (reconciliationBlock) return { ok: false, error: reconciliationBlock };
  const exceptionsBlock = evaluateUnresolvedVendorPaymentExceptionsBlockAccountChange(usage.buckets.vendorPaymentRunsWithFailedOrReturned ?? 0);
  if (exceptionsBlock) return { ok: false, error: exceptionsBlock };

  if (!historyAdjust) {
    const capabilities = await getCapabilitiesForBankAccount(supabase, input.id);
    const readiness: CompanyBankReadinessResult = computeReadinessForAccount(acc, capabilities);
    const capConflict = evaluateCapabilityConflictForDelete(capabilities, readiness, usage.totalCount > 0);
    if (capConflict) {
      return { ok: false, error: capConflict };
    }
  }

  if (historyAdjust) {
    const detached = await detachHistoricalBankReferences(supabase, tenantId, input.id);
    if (!detached.ok) return { ok: false, error: detached.error };
  }

  const { error } = await supabase.from("company_bank_accounts").delete().eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.company.banking);
  revalidatePath(Routes.company.profile);
  return { ok: true };
}
