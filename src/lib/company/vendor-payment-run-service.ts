/**
 * VPER-04: Vendor Payment Run Service.
 * Kanonische Logik für CRUD, Validierung und Capability-Gates.
 * VPER-03: Nutzt Purpose-Matrix und Readiness konsequent.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  canTransitionRunStatus,
  type VendorPaymentRunStatus,
  type VendorPaymentRun,
  type VendorPaymentRunItem,
  type ValidationSummary,
  type VendorPaymentItemSourceType,
  type VendorPaymentRunItemStatus,
  type VendorPaymentRunExecutionStatus,
  type VendorPaymentRunItemExecutionStatus,
  type ExportApprovalStatus,
  type BankSubmissionStatus,
} from "./vendor-payment-run-types";
import { checkAllowedForVendorPayments } from "./company-bank-purpose-matrix";
import {
  isVendorPaymentRunExecutionLocked,
  canSubmitVendorPaymentRun,
  isSepaGovernanceSatisfiedForExecutionSubmit,
  canMarkVendorPaymentRunExecuted,
  canReverseVendorPaymentRun,
  deriveVendorPaymentRunExecutionSummary,
  VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS,
} from "./vendor-payment-run-execution-lifecycle";
import { getCapabilitiesForBankAccount } from "./company-bank-capabilities";
import { computeReadinessForAccount } from "./company-bank-readiness";
import type { CompanyBankAccount } from "./company-bank-account-types";
import { listCompanyBankAccountsForTenant, getCompanyBankAccountById } from "./company-banking";
import { countExportsForRun, getLastExportForRun } from "./vendor-payment-run-export";

/** VPER-03: Fehlercodes für Vendor-Payment-Gates. */
export const VENDOR_PAYMENT_RUN_ERROR_KEYS = {
  accountNotAllowedForVendorPayments: "accountNotAllowedForVendorPayments",
  accountNotReadinessReady: "accountNotReadinessReady",
  exportProfilePreparedOnly: "exportProfilePreparedOnly",
  invalidStatusTransition: "invalidStatusTransition",
  runNotFound: "runNotFound",
  itemNotFound: "itemNotFound",
  validationFailed: "validationFailed",
  runNotValidated: "runNotValidated",
  runAlreadyCancelled: "runAlreadyCancelled",
  noExportArtifact: "noExportArtifact",
  /** VPEL-02 */
  itemCompositionLocked: "itemCompositionLocked",
} as const;

type RunRow = {
  id: string;
  tenant_id: string;
  run_number: string;
  status: string;
  bank_account_id: string;
  export_profile_code: string | null;
  execution_purpose: string;
  currency_code: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  exported_at: string | null;
  cancelled_at: string | null;
  validation_summary_json: unknown;
  notes: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  execution_status: string;
  execution_reference: string | null;
  execution_note: string | null;
  locked_at: string | null;
  execution_date: string | null;
  approval_status: string;
  bank_submission_status: string;
  submission_reference: string | null;
  submitted_note: string | null;
  manual_closed_at: string | null;
  manual_closed_by: string | null;
  manual_close_resolution_note: string | null;
  finalized_at: string | null;
  finalized_by: string | null;
  finalization_note: string | null;
};

type ItemRow = {
  id: string;
  tenant_id: string;
  run_id: string;
  source_type: string;
  source_id: string | null;
  payee_vendor_id: string;
  amount_gross: number;
  currency_code: string;
  payment_reference: string | null;
  remittance_text: string | null;
  item_status: string;
  snapshot_json: unknown;
  created_at: string;
  execution_status: string;
  executed_at: string | null;
  execution_reference: string | null;
  failure_reason: string | null;
  reversed_at: string | null;
  reversal_reason: string | null;
};

function mapRunRow(row: RunRow): VendorPaymentRun {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    runNumber: row.run_number,
    status: row.status as VendorPaymentRunStatus,
    bankAccountId: row.bank_account_id,
    exportProfileCode: row.export_profile_code,
    executionPurpose: row.execution_purpose as "vendor_payments",
    currencyCode: row.currency_code,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    exportedAt: row.exported_at,
    cancelledAt: row.cancelled_at,
    validationSummaryJson: row.validation_summary_json,
    notes: row.notes,
    submittedAt: row.submitted_at ?? null,
    submittedBy: row.submitted_by ?? null,
    executionStatus: (row.execution_status || "not_submitted") as VendorPaymentRunExecutionStatus,
    executionReference: row.execution_reference ?? null,
    executionNote: row.execution_note ?? null,
    lockedAt: row.locked_at ?? null,
    executionDate: row.execution_date ?? null,
    approvalStatus: (row.approval_status || "not_required") as ExportApprovalStatus,
    bankSubmissionStatus: (row.bank_submission_status || "not_submitted") as BankSubmissionStatus,
    submissionReference: row.submission_reference ?? null,
    submittedNote: row.submitted_note ?? null,
    manualClosedAt: row.manual_closed_at ?? null,
    manualClosedBy: row.manual_closed_by ?? null,
    manualCloseResolutionNote: row.manual_close_resolution_note ?? null,
    finalizedAt: row.finalized_at ?? null,
    finalizedBy: row.finalized_by ?? null,
    finalizationNote: row.finalization_note ?? null,
  };
}

function mapItemRow(row: ItemRow): VendorPaymentRunItem {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    runId: row.run_id,
    sourceType: row.source_type as VendorPaymentItemSourceType,
    sourceId: row.source_id,
    payeeVendorId: row.payee_vendor_id,
    amountGross: Number(row.amount_gross),
    currencyCode: row.currency_code,
    paymentReference: row.payment_reference,
    remittanceText: row.remittance_text,
    itemStatus: row.item_status as VendorPaymentRunItemStatus,
    snapshotJson: row.snapshot_json,
    createdAt: row.created_at,
    executionStatus: (row.execution_status || "pending") as VendorPaymentRunItemExecutionStatus,
    executedAt: row.executed_at ?? null,
    executionReference: row.execution_reference ?? null,
    failureReason: row.failure_reason ?? null,
    reversedAt: row.reversed_at ?? null,
    reversalReason: row.reversal_reason ?? null,
  };
}

/** VPER-03: Prüft ob Konto für Vendor Payments geeignet ist. */
export async function checkBankAccountAllowedForVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  bankAccountId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [account, capabilities] = await Promise.all([
    getCompanyBankAccountById(supabase, tenantId, bankAccountId),
    getCapabilitiesForBankAccount(supabase, bankAccountId),
  ]);
  if (!account) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  const purposeCheck = checkAllowedForVendorPayments(capabilities);
  if (!purposeCheck.ok) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.accountNotAllowedForVendorPayments };
  }
  const readiness = computeReadinessForAccount(account, capabilities);
  if (readiness.vendorPayments.status === "blocked" || readiness.vendorPayments.status === "not_applicable") {
    return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.accountNotReadinessReady };
  }
  if (readiness.exportProfile.status === "warning" && readiness.exportProfile.reasons.includes("prepared_only")) {
    return { ok: true }; // Erlaubt, aber als vorbereitet – Validierung gibt warning
  }
  return { ok: true };
}

/** Generiert nächste run_number. */
async function nextRunNumber(supabase: SupabaseClient, tenantId: string): Promise<string> {
  const { data } = await supabase
    .from("vendor_payment_runs")
    .select("run_number")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(100);
  const numbers = (data ?? []).map((r) => (r as { run_number: string }).run_number);
  let n = 1;
  for (const num of numbers) {
    const m = num.match(/^VPR-(\d+)$/);
    if (m) n = Math.max(n, parseInt(m[1], 10) + 1);
  }
  return `VPR-${String(n).padStart(6, "0")}`;
}

export async function listVendorPaymentRuns(
  supabase: SupabaseClient,
  tenantId: string
): Promise<VendorPaymentRun[]> {
  const { data, error } = await supabase
    .from("vendor_payment_runs")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => mapRunRow(r as RunRow));
}

export async function getVendorPaymentRunById(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<VendorPaymentRun | null> {
  const { data, error } = await supabase
    .from("vendor_payment_runs")
    .select("*")
    .eq("id", runId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapRunRow(data as RunRow) : null;
}

export async function getVendorPaymentRunItems(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<VendorPaymentRunItem[]> {
  const { data, error } = await supabase
    .from("vendor_payment_run_items")
    .select("*")
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => mapItemRow(r as ItemRow));
}

export async function createVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  input: {
    bankAccountId: string;
    exportProfileCode?: string | null;
    currencyCode?: string;
    executionDate?: string | null;
    createdBy?: string | null;
    notes?: string | null;
  }
): Promise<{ ok: true; run: VendorPaymentRun } | { ok: false; error: string }> {
  const gate = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, input.bankAccountId);
  if (!gate.ok) return gate;
  const runNumber = await nextRunNumber(supabase, tenantId);
  const executionDate = input.executionDate?.trim() || new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("vendor_payment_runs")
    .insert({
      tenant_id: tenantId,
      run_number: runNumber,
      status: "draft",
      bank_account_id: input.bankAccountId,
      export_profile_code: input.exportProfileCode ?? null,
      execution_purpose: "vendor_payments",
      currency_code: input.currencyCode ?? "EUR",
      execution_date: executionDate,
      created_by: input.createdBy ?? null,
      notes: input.notes ?? null,
    })
    .select()
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, run: mapRunRow(data as RunRow) };
}

export async function addItemToVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: {
    payeeVendorId: string;
    amountGross: number;
    currencyCode?: string;
    paymentReference?: string | null;
    remittanceText?: string | null;
    sourceType?: VendorPaymentItemSourceType;
    sourceId?: string | null;
  }
): Promise<{ ok: true; item: VendorPaymentRunItem } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (isVendorPaymentRunExecutionLocked(run)) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.itemCompositionLocked };
  if (run.status !== "draft") return { ok: false, error: "Run must be in draft to add items" };
  if (input.amountGross <= 0) return { ok: false, error: "amountGross must be positive" };
  const { data, error } = await supabase
    .from("vendor_payment_run_items")
    .insert({
      tenant_id: tenantId,
      run_id: runId,
      source_type: input.sourceType ?? "manual",
      source_id: input.sourceId ?? null,
      payee_vendor_id: input.payeeVendorId,
      amount_gross: input.amountGross,
      currency_code: input.currencyCode ?? run.currencyCode,
      payment_reference: input.paymentReference ?? null,
      remittance_text: input.remittanceText ?? null,
      item_status: "included",
      execution_status: "pending",
    })
    .select()
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, item: mapItemRow(data as ItemRow) };
}

export async function removeItemFromVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  itemId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (isVendorPaymentRunExecutionLocked(run)) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.itemCompositionLocked };
  if (run.status !== "draft") return { ok: false, error: "Run must be in draft to remove items" };
  const { error } = await supabase
    .from("vendor_payment_run_items")
    .delete()
    .eq("id", itemId)
    .eq("run_id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPER-04: Validierung – tenant-sicher, positiver Betrag, Währung, Empfänger. */
async function validateRunItems(
  supabase: SupabaseClient,
  tenantId: string,
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[]
): Promise<ValidationSummary> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const itemResults: { itemId: string; ok: boolean; error?: string }[] = [];
  const capabilities = await getCapabilitiesForBankAccount(supabase, run.bankAccountId);
  const readiness = computeReadinessForAccount(
    { id: run.bankAccountId, isActive: true },
    capabilities
  );
  if (readiness.exportProfile.status === "warning" && readiness.exportProfile.reasons.includes("prepared_only")) {
    warnings.push("exportProfilePreparedOnly");
  }
  for (const item of items) {
    if (item.itemStatus !== "included") {
      itemResults.push({ itemId: item.id, ok: true });
      continue;
    }
    const itemErrors: string[] = [];
    if (item.amountGross <= 0) itemErrors.push("amountMustBePositive");
    if (item.currencyCode !== run.currencyCode) itemErrors.push("currencyMismatch");
    if (!item.payeeVendorId?.trim()) itemErrors.push("payeeRequired");
    const { data: vendor } = await supabase
      .schema("finance")
      .from("vendors")
      .select("id")
      .eq("id", item.payeeVendorId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (!vendor) itemErrors.push("payeeVendorNotFound");
    const ok = itemErrors.length === 0;
    itemResults.push({ itemId: item.id, ok, error: itemErrors.join(", ") });
    if (!ok) errors.push(`Item ${item.id}: ${itemErrors.join(", ")}`);
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    itemResults,
  };
}

export async function validateVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{ ok: true; summary: ValidationSummary } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (run.status !== "draft") return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.invalidStatusTransition };
  const gate = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, run.bankAccountId);
  if (!gate.ok) return gate;
  const items = await getVendorPaymentRunItems(supabase, tenantId, runId);
  const summary = await validateRunItems(supabase, tenantId, run, items);
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      validation_summary_json: summary,
      ...(summary.ok ? { status: "validated" as const } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true, summary };
}

export async function markVendorPaymentRunExported(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (!canTransitionRunStatus(run.status, "exported")) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.invalidStatusTransition };
  }
  const exportCount = await countExportsForRun(supabase, tenantId, runId);
  if (exportCount === 0) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.noExportArtifact };
  }
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      status: "exported",
      exported_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("vendor_payment_run_items")
    .update({ item_status: "exported" })
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .eq("item_status", "included");
  return { ok: true };
}

export async function cancelVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (run.status === "cancelled") return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runAlreadyCancelled };
  if (!canTransitionRunStatus(run.status, "cancelled")) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.invalidStatusTransition };
  }
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPEL-03: Submit run for execution tracking. Requires validated/exported + export artifact. */
export async function submitVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: { executionReference?: string | null; executionNote?: string | null; submittedBy: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [run, exportCount, sepaExport] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, runId),
    countExportsForRun(supabase, tenantId, runId),
    getLastExportForRun(supabase, tenantId, runId, "sepa_credit_transfer_pain_001_001_03_prepared"),
  ]);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  const bankCheck = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, run.bankAccountId);
  if (!bankCheck.ok) return { ok: false, error: bankCheck.error };
  const sepaSnap = sepaExport
    ? { approvalStatus: sepaExport.approvalStatus, isReleased: sepaExport.isReleased }
    : null;
  if (sepaSnap && !isSepaGovernanceSatisfiedForExecutionSubmit(sepaSnap)) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.executionSubmitGovernanceBlocked };
  }
  if (!canSubmitVendorPaymentRun(run, exportCount > 0, sepaSnap)) {
    if (run.status !== "validated" && run.status !== "exported") {
      return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.runNotValidatedOrExported };
    }
    if (exportCount === 0) return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.noExportArtifact };
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.alreadySubmitted };
  }
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      execution_status: "submitted",
      submitted_at: new Date().toISOString(),
      submitted_by: input.submittedBy,
      execution_reference: input.executionReference ?? null,
      execution_note: input.executionNote ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("vendor_payment_run_items")
    .update({ execution_status: "submitted" })
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .in("item_status", ["included", "exported"]);
  return { ok: true };
}

/** VPEL-03: Mark single item as executed. */
export async function markVendorPaymentRunItemExecuted(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  itemId: string,
  input: { executionReference?: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  const bankCheck = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, run.bankAccountId);
  if (!bankCheck.ok) return { ok: false, error: bankCheck.error };
  if (run.executionStatus !== "submitted" && run.executionStatus !== "partially_executed") {
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.runNotSubmitted };
  }
  const items = await getVendorPaymentRunItems(supabase, tenantId, runId);
  const item = items.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.itemNotFound };
  if (item.itemStatus !== "included" && item.itemStatus !== "exported") return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.itemNotFound };
  const { error } = await supabase
    .from("vendor_payment_run_items")
    .update({
      execution_status: "executed",
      executed_at: new Date().toISOString(),
      execution_reference: input.executionReference ?? null,
    })
    .eq("id", itemId)
    .eq("run_id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  const updatedItems = await getVendorPaymentRunItems(supabase, tenantId, runId);
  const summary = deriveVendorPaymentRunExecutionSummary(updatedItems);
  await supabase
    .from("vendor_payment_runs")
    .update({
      execution_status: summary.executionStatus,
      locked_at: summary.executionStatus === "executed" ? new Date().toISOString() : run.lockedAt,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  return { ok: true };
}

/** VPEL-03: Mark single item as failed. */
export async function markVendorPaymentRunItemFailed(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  itemId: string,
  input: { failureReason: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!input.failureReason?.trim()) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.failureReasonRequired };
  }
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  const bankCheck = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, run.bankAccountId);
  if (!bankCheck.ok) return { ok: false, error: bankCheck.error };
  if (run.executionStatus !== "submitted" && run.executionStatus !== "partially_executed") {
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.runNotSubmitted };
  }
  const items = await getVendorPaymentRunItems(supabase, tenantId, runId);
  const item = items.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.itemNotFound };
  if (item.itemStatus !== "included" && item.itemStatus !== "exported") return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.itemNotFound };
  const { error } = await supabase
    .from("vendor_payment_run_items")
    .update({
      execution_status: "failed",
      failure_reason: input.failureReason.trim(),
    })
    .eq("id", itemId)
    .eq("run_id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  const updatedItems = await getVendorPaymentRunItems(supabase, tenantId, runId);
  const summary = deriveVendorPaymentRunExecutionSummary(updatedItems);
  await supabase
    .from("vendor_payment_runs")
    .update({
      execution_status: summary.executionStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  return { ok: true };
}

/** VPEL-03: Mark run as executed when all items executed. */
export async function markVendorPaymentRunExecuted(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [run, items] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, runId),
    getVendorPaymentRunItems(supabase, tenantId, runId),
  ]);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  const bankCheck = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, run.bankAccountId);
  if (!bankCheck.ok) return { ok: false, error: bankCheck.error };
  if (!canMarkVendorPaymentRunExecuted(run, items)) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.notAllItemsExecuted };
  }
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      execution_status: "executed",
      locked_at: run.lockedAt ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPSR-04: Mark run as submitted manually (no real Bank API). Requires approved SEPA export. */
export async function markVendorPaymentRunSubmittedManually(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: {
    submissionReference: string;
    submittedNote?: string | null;
    submittedBy: string | null;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (run.bankSubmissionStatus === "submitted_manually") {
    return { ok: false, error: "Run already marked as submitted" };
  }
  const { getApprovedSepaExportWithXml } = await import("./vendor-payment-run-export");
  const approved = await getApprovedSepaExportWithXml(supabase, tenantId, runId);
  if (!approved) {
    return { ok: false, error: "No approved final SEPA pain.001 export – approve an export first" };
  }
  const ref = input.submissionReference?.trim();
  if (!ref) return { ok: false, error: "submissionReference required" };
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      bank_submission_status: "submitted_manually",
      submission_reference: ref,
      submitted_note: input.submittedNote?.trim() || null,
      submitted_at: new Date().toISOString(),
      submitted_by: input.submittedBy,
      execution_status: "submitted",
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("vendor_payment_run_items")
    .update({ execution_status: "submitted" })
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .in("item_status", ["included", "exported"]);
  return { ok: true };
}

/** VPEL-03: Reverse run. Requires reversal_reason. */
export async function reverseVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: { reversalReason: string }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const reason = input.reversalReason?.trim();
  if (!reason) return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.reversalReasonRequired };
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  const bankCheck = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, run.bankAccountId);
  if (!bankCheck.ok) return { ok: false, error: bankCheck.error };
  if (!canReverseVendorPaymentRun(run)) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_EXECUTION_ERROR_KEYS.runNotReversible };
  }
  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      execution_status: "reversed",
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  await supabase
    .from("vendor_payment_run_items")
    .update({
      execution_status: "reversed",
      reversed_at: new Date().toISOString(),
      reversal_reason: reason,
    })
    .eq("run_id", runId)
    .eq("tenant_id", tenantId)
    .in("execution_status", ["pending", "submitted", "executed", "failed"]);
  return { ok: true };
}

/** VPCR-03: Error keys for manual close / reopen. */
export const VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS = {
  runInDraft: "manualCloseRunInDraft",
  resolutionNoteRequired: "resolutionNoteRequired",
  blockerExceptionsPresent: "blockerExceptionsPresent",
  runNotManuallyClosed: "runNotManuallyClosed",
} as const;

/** VPCR-03: Close run manually. Only when not draft; resolution_note required; blocked when blocker exceptions. */
export async function closeVendorPaymentRunManually(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: { resolutionNote: string; closedBy: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const note = input.resolutionNote?.trim();
  if (!note) return { ok: false, error: VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS.resolutionNoteRequired };

  const [run, items] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, runId),
    getVendorPaymentRunItems(supabase, tenantId, runId),
  ]);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (run.status === "draft") {
    return { ok: false, error: VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS.runInDraft };
  }
  if (run.status === "cancelled") {
    return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runAlreadyCancelled };
  }
  if (run.manualClosedAt) {
    return { ok: false, error: "Run already manually closed" };
  }

  const { getReconciliationRunSummary } = await import("./vendor-payment-run-reconciliation");
  const { loadVendorPaymentRunExceptions } = await import("./vendor-payment-run-exceptions");
  const { computeVendorPaymentRunReconciliationClosure } = await import("./vendor-payment-run-reconciliation-closure");

  const reconciliationSummary = await getReconciliationRunSummary(
    supabase,
    tenantId,
    runId,
    items.map((i) => i.id)
  );
  const exceptions = await loadVendorPaymentRunExceptions(
    supabase,
    tenantId,
    runId,
    run,
    items,
    reconciliationSummary
  );
  const hasBlocker = exceptions.some((e) => e.severity === "blocker");
  if (hasBlocker) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS.blockerExceptionsPresent };
  }

  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      manual_closed_at: new Date().toISOString(),
      manual_closed_by: input.closedBy,
      manual_close_resolution_note: note,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPCR-03: Reopen run. Only for manually closed runs. */
export async function reopenVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (!run.manualClosedAt) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_MANUAL_CLOSE_ERROR_KEYS.runNotManuallyClosed };
  }

  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      manual_closed_at: null,
      manual_closed_by: null,
      manual_close_resolution_note: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPFO-03: Error keys for finalization. */
export const VENDOR_PAYMENT_RUN_FINALIZATION_ERROR_KEYS = {
  vendorPaymentRunFinalizationBlocked: "vendorPaymentRunFinalizationBlocked",
  vendorPaymentRunNotFinalized: "vendorPaymentRunNotFinalized",
  vendorPaymentRunFinalizationReopenNotAllowed: "vendorPaymentRunFinalizationReopenNotAllowed",
} as const;

/** VPFO-03: Finalize run. Only when computeVendorPaymentRunFinalization().canFinalize === true. */
export async function finalizeVendorPaymentRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: { finalizationNote?: string | null; finalizedBy: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const [run, items] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, runId),
    getVendorPaymentRunItems(supabase, tenantId, runId),
  ]);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (run.finalizedAt) {
    return { ok: false, error: "Run already finalized" };
  }

  const { getReconciliationRunSummary } = await import("./vendor-payment-run-reconciliation");
  const { loadVendorPaymentRunExceptions } = await import("./vendor-payment-run-exceptions");
  const { computeVendorPaymentRunReconciliationClosure } = await import("./vendor-payment-run-reconciliation-closure");
  const { computeVendorPaymentRunFinalization } = await import("./vendor-payment-run-finalization");

  const reconciliationSummary = await getReconciliationRunSummary(
    supabase,
    tenantId,
    runId,
    items.map((i) => i.id)
  );
  const exceptions = await loadVendorPaymentRunExceptions(
    supabase,
    tenantId,
    runId,
    run,
    items,
    reconciliationSummary
  );
  const closureResult = computeVendorPaymentRunReconciliationClosure({
    run: {
      status: run.status,
      executionStatus: run.executionStatus,
      manualClosedAt: run.manualClosedAt,
      manualClosedBy: run.manualClosedBy,
      manualCloseResolutionNote: run.manualCloseResolutionNote,
    },
    items,
    reconciliationSummary,
    hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
    hasUnmatchedFeedback: false,
  });
  const finalizationResult = computeVendorPaymentRunFinalization({
    run: {
      status: run.status,
      executionStatus: run.executionStatus,
      finalizedAt: run.finalizedAt,
      submissionReference: run.submissionReference,
    },
    items,
    closureStatus: closureResult.status,
    hasBlockerExceptions: exceptions.some((e) => e.severity === "blocker"),
    unreconciledCount: reconciliationSummary.unreconciledCount,
  });

  if (!finalizationResult.canFinalize) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_FINALIZATION_ERROR_KEYS.vendorPaymentRunFinalizationBlocked };
  }

  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      finalized_at: new Date().toISOString(),
      finalized_by: input.finalizedBy,
      finalization_note: input.finalizationNote?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** VPFO-03: Reopen finalized run. Note required. */
export async function reopenVendorPaymentRunFinalization(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  input: { reopenNote: string; reopenedBy: string | null }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const note = input.reopenNote?.trim();
  if (!note) {
    return { ok: false, error: "reopenNote required" };
  }

  const run = await getVendorPaymentRunById(supabase, tenantId, runId);
  if (!run) return { ok: false, error: VENDOR_PAYMENT_RUN_ERROR_KEYS.runNotFound };
  if (!run.finalizedAt) {
    return { ok: false, error: VENDOR_PAYMENT_RUN_FINALIZATION_ERROR_KEYS.vendorPaymentRunNotFinalized };
  }

  const { error } = await supabase
    .from("vendor_payment_runs")
    .update({
      finalized_at: null,
      finalized_by: null,
      finalization_note: note,
      updated_at: new Date().toISOString(),
    })
    .eq("id", runId)
    .eq("tenant_id", tenantId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Liefert Konten, die für Vendor Payments nutzbar sind. */
export async function listVendorPaymentCapableAccounts(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ id: string; accountLabel: string; iban: string }[]> {
  const accounts = await listVendorPaymentCapableAccountsAsCompanyBankAccounts(supabase, tenantId);
  return accounts.map((a) => ({ id: a.id, accountLabel: a.accountLabel, iban: a.iban }));
}

/** VPBR-05: Get run with reconciliation summary. Does not overwrite execution/approval/submission history. */
export async function getVendorPaymentRunWithReconciliationSummary(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<{
  run: VendorPaymentRun | null;
  items: VendorPaymentRunItem[];
  reconciliationSummary: Awaited<ReturnType<typeof import("./vendor-payment-run-reconciliation").getReconciliationRunSummary>> | null;
}> {
  const [run, items] = await Promise.all([
    getVendorPaymentRunById(supabase, tenantId, runId),
    getVendorPaymentRunItems(supabase, tenantId, runId),
  ]);
  if (!run) return { run: null, items: [], reconciliationSummary: null };
  const { getReconciliationRunSummary } = await import("./vendor-payment-run-reconciliation");
  const reconciliationSummary = await getReconciliationRunSummary(
    supabase,
    tenantId,
    runId,
    items.map((i) => i.id)
  );
  return { run, items, reconciliationSummary };
}

/** Liefert vendor-payment-fähige Konten als CompanyBankAccount[] für CompanyBankSelector. */
export async function listVendorPaymentCapableAccountsAsCompanyBankAccounts(
  supabase: SupabaseClient,
  tenantId: string
): Promise<CompanyBankAccount[]> {
  const accounts = await listCompanyBankAccountsForTenant(supabase, tenantId);
  const result: CompanyBankAccount[] = [];
  for (const acc of accounts) {
    const gate = await checkBankAccountAllowedForVendorPaymentRun(supabase, tenantId, acc.id);
    if (gate.ok) result.push(acc);
  }
  return result;
}
