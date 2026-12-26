/**
 * CBUT-02: Usage traceability – live vs snapshot split.
 * Replaces undifferentiated counting with explicit live/snapshot classification.
 *
 * Live: branding, templates, draft/editable invoices, draft/editable offers.
 * Snapshot: persisted company_snapshot in sent/frozen invoices and offers (bank.id = accountId).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  CompanyBankUsageBucket,
  CompanyBankUsageTraceability,
  CompanyBankUsageUiSummary,
} from "./company-bank-account-types";
import {
  computeLiveFromBuckets,
  computeSnapshotFromBuckets,
  computeTotalFromBuckets,
} from "./company-bank-account-types";

const INVOICE_LIVE_STATUSES = ["draft"] as const;
const OFFER_LIVE_STATUSES = ["draft", "request"] as const;

async function countBrandingLive(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .schema("core")
    .from("company_branding")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId);
  return count ?? 0;
}

async function countTemplateLive(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .schema("templates_core")
    .from("template_definitions")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId);
  return count ?? 0;
}

async function countInvoiceLive(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("finance_invoices")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .in("status", [...INVOICE_LIVE_STATUSES]);
  return count ?? 0;
}

async function countOfferLive(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .schema("finance")
    .from("offers")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .in("status", [...OFFER_LIVE_STATUSES]);
  return count ?? 0;
}

async function countInvoiceSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data, error } = await supabase
    .from("finance_invoices")
    .select("id, company_snapshot, status")
    .eq("tenant_id", tenantId)
    .not("company_snapshot", "is", null)
    .neq("status", "draft");
  if (error) return 0;
  const accountIdStr = accountId;
  return (data ?? []).filter(
    (r) => (r.company_snapshot as { bank?: { id?: string } } | null)?.bank?.id === accountIdStr
  ).length;
}

async function countOfferSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data, error } = await supabase
    .schema("finance")
    .from("offers")
    .select("id, company_snapshot, status")
    .eq("tenant_id", tenantId)
    .not("company_snapshot", "is", null);
  if (error) return 0;
  const accountIdStr = accountId;
  return (data ?? []).filter(
    (r) =>
      !OFFER_LIVE_STATUSES.includes(r.status as (typeof OFFER_LIVE_STATUSES)[number]) &&
      (r.company_snapshot as { bank?: { id?: string } } | null)?.bank?.id === accountIdStr
  ).length;
}

/** VPER-07: Live = draft, validated (Runs noch in Bearbeitung). */
async function countVendorPaymentRunsLive(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("vendor_payment_runs")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .in("status", ["draft", "validated"]);
  return count ?? 0;
}

/** VPER-07: Snapshot = exported (Runs abgeschlossen/exportiert). */
async function countVendorPaymentRunsSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("vendor_payment_runs")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .eq("status", "exported");
  return count ?? 0;
}

/** VPEL-05: Execution-tracked Runs (submitted | partially_executed | executed | failed | reversed). */
async function countVendorPaymentRunsExecutionTracked(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("vendor_payment_runs")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .in("execution_status", ["submitted", "partially_executed", "executed", "failed", "reversed"]);
  return count ?? 0;
}

/** VPSR-07 + VPFO-06: Runs with approved/submitted – nur nicht finalisierte blockieren Kontoänderungen. */
async function countVendorPaymentRunsApprovedOrSubmitted(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const [runsSubmitted, exportsApproved] = await Promise.all([
    supabase
      .from("vendor_payment_runs")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("bank_account_id", accountId)
      .eq("bank_submission_status", "submitted_manually")
      .is("finalized_at", null),
    supabase
      .from("vendor_payment_run_exports")
      .select("run_id")
      .eq("tenant_id", tenantId)
      .eq("bank_account_id", accountId)
      .eq("approval_status", "approved")
      .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared"),
  ]);
  const submittedIds = new Set((runsSubmitted.data ?? []).map((r) => (r as { id: string }).id));
  const approvedRunIds = [...new Set((exportsApproved.data ?? []).map((e) => (e as { run_id: string }).run_id))];
  if (approvedRunIds.length > 0) {
    const { data: nonFinalized } = await supabase
      .from("vendor_payment_runs")
      .select("id")
      .in("id", approvedRunIds)
      .eq("tenant_id", tenantId)
      .is("finalized_at", null);
    (nonFinalized ?? []).forEach((r) => submittedIds.add((r as { id: string }).id));
  }
  return submittedIds.size;
}

/** VPCR-06 + VPFO-06: Runs with failed/returned – nur nicht finalisierte blockieren. */
async function countVendorPaymentRunsWithFailedOrReturned(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data: runs } = await supabase
    .from("vendor_payment_runs")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .is("finalized_at", null);
  const runIds = (runs ?? []).map((r) => (r as { id: string }).id);
  if (runIds.length === 0) return 0;
  const { data: events } = await supabase
    .from("vendor_payment_run_reconciliation_events")
    .select("run_id")
    .in("run_id", runIds)
    .eq("tenant_id", tenantId)
    .in("event_type", ["booking_failed", "booking_returned"]);
  const runIdsWithFailed = new Set((events ?? []).map((e) => (e as { run_id: string }).run_id));
  return runIdsWithFailed.size;
}

/** VPBR-08 + VPFO-06: Runs with reconciliation events – nur nicht finalisierte blockieren. */
async function countVendorPaymentRunsWithReconciliation(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data: runs } = await supabase
    .from("vendor_payment_runs")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .is("finalized_at", null);
  const runIds = (runs ?? []).map((r) => (r as { id: string }).id);
  if (runIds.length === 0) return 0;
  const { data: events } = await supabase
    .from("vendor_payment_run_reconciliation_events")
    .select("run_id")
    .in("run_id", runIds)
    .eq("tenant_id", tenantId);
  const runIdsWithEvents = new Set((events ?? []).map((e) => (e as { run_id: string }).run_id));
  return runIdsWithEvents.size;
}

/** VPFO-07: Finalisierte Runs (finalized_at IS NOT NULL). */
async function countVendorPaymentRunsFinalized(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("vendor_payment_runs")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .not("finalized_at", "is", null);
  return count ?? 0;
}

/** VPGH-07: Runs with SEPA export approval_status=pending (genehmigungspflichtig, nicht finalisiert) – blockieren Kontoänderungen. */
async function countVendorPaymentRunsWithGovernancePending(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data: exports } = await supabase
    .from("vendor_payment_run_exports")
    .select("run_id")
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .eq("approval_status", "pending")
    .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared");
  const runIds = [...new Set((exports ?? []).map((e) => e.run_id))];
  if (runIds.length === 0) return 0;
  const { data: nonFinalized } = await supabase
    .from("vendor_payment_runs")
    .select("id")
    .in("id", runIds)
    .eq("tenant_id", tenantId)
    .neq("status", "cancelled")
    .is("finalized_at", null);
  return (nonFinalized ?? []).length;
}

/** VPFO-07: Nicht finalisierte Runs (finalized_at IS NULL, status != cancelled). */
async function countVendorPaymentRunsNonFinalized(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("vendor_payment_runs")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .neq("status", "cancelled")
    .is("finalized_at", null);
  return count ?? 0;
}

/** VPSR-08: Exports with approval_status=approved. */
async function countVendorPaymentRunExportsApproved(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { count } = await supabase
    .from("vendor_payment_run_exports")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId)
    .eq("approval_status", "approved");
  return count ?? 0;
}

/** VPSO-05: Export-Artefakte Live = Run validated. */
async function countVendorPaymentRunExportsLive(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data: exports } = await supabase
    .from("vendor_payment_run_exports")
    .select("run_id")
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId);
  const runIds = [...new Set((exports ?? []).map((e) => e.run_id))];
  if (runIds.length === 0) return 0;
  const { data: runs } = await supabase
    .from("vendor_payment_runs")
    .select("id, status")
    .in("id", runIds)
    .eq("tenant_id", tenantId);
  const validatedRunIds = new Set((runs ?? []).filter((r) => r.status === "validated").map((r) => r.id));
  return (exports ?? []).filter((e) => validatedRunIds.has(e.run_id)).length;
}

/** VPSO-05: Export-Artefakte Snapshot = Run exported. */
async function countVendorPaymentRunExportsSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  accountId: string
): Promise<number> {
  const { data: exports } = await supabase
    .from("vendor_payment_run_exports")
    .select("run_id")
    .eq("tenant_id", tenantId)
    .eq("bank_account_id", accountId);
  const runIds = [...new Set((exports ?? []).map((e) => e.run_id))];
  if (runIds.length === 0) return 0;
  const { data: runs } = await supabase
    .from("vendor_payment_runs")
    .select("id, status")
    .in("id", runIds)
    .eq("tenant_id", tenantId);
  const exportedRunIds = new Set((runs ?? []).filter((r) => r.status === "exported").map((r) => r.id));
  return (exports ?? []).filter((e) => exportedRunIds.has(e.run_id)).length;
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
    query = query
      .eq("legal_entity_id", context.legalEntityId)
      .is("location_id", null)
      .eq("is_primary_legal_entity", true);
  } else if (context.isPrimaryLocation && context.locationId) {
    query = query.eq("location_id", context.locationId).eq("is_primary_location", true);
  } else {
    return 0;
  }

  const { count } = await query;
  return count ?? 0;
}

function deriveDeleteBlockerReason(
  liveCount: number,
  snapshotCount: number,
  isResolvedPrimary: boolean
): CompanyBankUsageTraceability["deleteBlockerReason"] {
  if (isResolvedPrimary) return "primary";
  const total = liveCount + snapshotCount;
  if (total === 0) return "none";
  if (liveCount > 0 && snapshotCount === 0) return "live_only";
  if (liveCount === 0 && snapshotCount > 0) return "snapshot_only";
  return "mixed";
}

function deriveDeactivateBlockerReason(
  wouldLeaveScopeWithoutPrimary: boolean
): CompanyBankUsageTraceability["deactivateBlockerReason"] {
  return wouldLeaveScopeWithoutPrimary ? "last_primary" : "none";
}

/**
 * CBUT-02: Analyzes usage with live vs snapshot classification.
 */
export async function getCompanyBankAccountUsageTraceability(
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
): Promise<CompanyBankUsageTraceability> {
  const [
    brandingLive,
    templateLive,
    invoiceLive,
    offerLive,
    invoiceSnapshot,
    offerSnapshot,
    vendorPaymentRunsLive,
    vendorPaymentRunsSnapshot,
    vendorPaymentRunsExecutionTracked,
    vendorPaymentRunsApprovedOrSubmitted,
    vendorPaymentRunsWithGovernancePending,
    vendorPaymentRunsWithReconciliation,
    vendorPaymentRunsWithFailedOrReturned,
    vendorPaymentRunsFinalized,
    vendorPaymentRunsNonFinalized,
    vendorPaymentRunExportsLive,
    vendorPaymentRunExportsSnapshot,
    vendorPaymentRunExportsApproved,
    otherPrimariesCount,
  ] = await Promise.all([
    countBrandingLive(supabase, tenantId, accountId),
    countTemplateLive(supabase, tenantId, accountId),
    countInvoiceLive(supabase, tenantId, accountId),
    countOfferLive(supabase, tenantId, accountId),
    countInvoiceSnapshot(supabase, tenantId, accountId),
    countOfferSnapshot(supabase, tenantId, accountId),
    countVendorPaymentRunsLive(supabase, tenantId, accountId),
    countVendorPaymentRunsSnapshot(supabase, tenantId, accountId),
    countVendorPaymentRunsExecutionTracked(supabase, tenantId, accountId),
    countVendorPaymentRunsApprovedOrSubmitted(supabase, tenantId, accountId),
    countVendorPaymentRunsWithGovernancePending(supabase, tenantId, accountId),
    countVendorPaymentRunsWithReconciliation(supabase, tenantId, accountId),
    countVendorPaymentRunsWithFailedOrReturned(supabase, tenantId, accountId),
    countVendorPaymentRunsFinalized(supabase, tenantId, accountId),
    countVendorPaymentRunsNonFinalized(supabase, tenantId, accountId),
    countVendorPaymentRunExportsLive(supabase, tenantId, accountId),
    countVendorPaymentRunExportsSnapshot(supabase, tenantId, accountId),
    countVendorPaymentRunExportsApproved(supabase, tenantId, accountId),
    countOtherActivePrimariesInScope(supabase, tenantId, accountId, context),
  ]);

  const buckets: CompanyBankUsageBucket = {
    brandingLive,
    templateLive,
    invoiceLive,
    offerLive,
    invoiceSnapshot,
    offerSnapshot,
    vendorPaymentRunsLive,
    vendorPaymentRunsSnapshot,
    vendorPaymentRunsExecutionTracked,
    vendorPaymentRunsApprovedOrSubmitted,
    vendorPaymentRunsWithGovernancePending,
    vendorPaymentRunsWithReconciliation,
    vendorPaymentRunsWithFailedOrReturned,
    vendorPaymentRunsFinalized,
    vendorPaymentRunsNonFinalized,
    vendorPaymentRunExportsLive,
    vendorPaymentRunExportsSnapshot,
    vendorPaymentRunExportsApproved,
  };

  const liveDirectCount = computeLiveFromBuckets(buckets);
  const snapshotFrozenCount = computeSnapshotFromBuckets(buckets);
  const totalCount = computeTotalFromBuckets(buckets);

  const isResolvedPrimary =
    (context.isPrimaryCompany && context.isActive) ||
    (context.isPrimaryLegalEntity && context.isActive) ||
    (context.isPrimaryLocation && context.isActive);
  const wouldLeaveScopeWithoutPrimary =
    isResolvedPrimary && context.isActive && otherPrimariesCount === 0;

  const canDelete =
    totalCount === 0 && !isResolvedPrimary;
  const canDeactivate = !wouldLeaveScopeWithoutPrimary;

  const deleteBlockerReason = deriveDeleteBlockerReason(
    liveDirectCount,
    snapshotFrozenCount,
    isResolvedPrimary
  );
  const deactivateBlockerReason = deriveDeactivateBlockerReason(wouldLeaveScopeWithoutPrimary);

  return {
    accountId,
    buckets,
    liveDirectCount,
    snapshotFrozenCount,
    totalCount,
    isResolvedPrimaryForScope: isResolvedPrimary,
    wouldLeaveScopeWithoutPrimary,
    canDelete,
    canDeactivate,
    deleteBlockerReason,
    deactivateBlockerReason,
  };
}

/**
 * Batch-fetch usage traceability for multiple accounts (for UI).
 */
export async function getUsageTraceabilityForAccounts(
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
): Promise<Map<string, CompanyBankUsageUiSummary>> {
  const result = new Map<string, CompanyBankUsageUiSummary>();
  await Promise.all(
    accounts.map(async (acc) => {
      const u = await getCompanyBankAccountUsageTraceability(supabase, tenantId, acc.id, {
        isPrimaryCompany: acc.isPrimaryCompany,
        isPrimaryLegalEntity: acc.isPrimaryLegalEntity,
        isPrimaryLocation: acc.isPrimaryLocation,
        isActive: acc.isActive,
        legalEntityId: acc.legalEntityId,
        locationId: acc.locationId,
      });
      result.set(acc.id, {
        accountId: u.accountId,
        liveDirectCount: u.liveDirectCount,
        snapshotFrozenCount: u.snapshotFrozenCount,
        totalCount: u.totalCount,
        canDelete: u.canDelete,
        canDeactivate: u.canDeactivate,
        deleteBlockerReason: u.deleteBlockerReason,
        deactivateBlockerReason: u.deactivateBlockerReason,
        buckets: u.buckets,
      });
    })
  );
  return result;
}
