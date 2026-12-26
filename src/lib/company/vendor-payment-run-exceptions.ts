/**
 * VPCR-02: Exception Case Model and Worklist.
 * Zentrale read-only Verdichtung von Ausnahmefällen aus Execution- und Reconciliation-Daten.
 * Keine Schreiboberfläche; Ausnahmen sind abgeleitet.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReconciliationRunSummary } from "./vendor-payment-run-reconciliation-types";
import type {
  VendorPaymentRun,
  VendorPaymentRunItem,
  VendorPaymentRunExecutionStatus,
  VendorPaymentRunItemExecutionStatus,
} from "./vendor-payment-run-types";
import type { ReconciliationItemSummary } from "./vendor-payment-run-reconciliation-types";

/** VPCR-02: Exception-Typen mit festen Codes. */
export const VENDOR_PAYMENT_RUN_EXCEPTION_CODES = [
  "item_failed",
  "item_returned",
  "unmatched_feedback",
  "missing_submission_confirmation",
  "partial_execution_mismatch",
  "manual_review_required",
] as const;
export type VendorPaymentRunExceptionCode = (typeof VENDOR_PAYMENT_RUN_EXCEPTION_CODES)[number];

export type ExceptionSeverity = "warning" | "blocker";

export type VendorPaymentRunException = {
  code: VendorPaymentRunExceptionCode;
  severity: ExceptionSeverity;
  runId: string;
  runItemId: string | null;
  /** Human-readable label key für i18n. */
  labelKey: string;
  /** Zusätzliche Referenzfelder (z. B. event_id, bank_reference). */
  referenceFields?: Record<string, string | null>;
};

/** I18n-Label-Keys für Exception-Codes. */
export const VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS: Record<
  VendorPaymentRunExceptionCode,
  string
> = {
  item_failed: "vpcr.exception.item_failed",
  item_returned: "vpcr.exception.item_returned",
  unmatched_feedback: "vpcr.exception.unmatched_feedback",
  missing_submission_confirmation: "vpcr.exception.missing_submission_confirmation",
  partial_execution_mismatch: "vpcr.exception.partial_execution_mismatch",
  manual_review_required: "vpcr.exception.manual_review_required",
};

/**
 * Ableitungsregeln (dokumentiert):
 * - item_failed: Item execution_status=failed oder Reconciliation lastOutcome=failed
 * - item_returned: Reconciliation lastOutcome=returned
 * - unmatched_feedback: VPBI-Preview oder externe Quelle meldet Feedback ohne Item-Match
 * - missing_submission_confirmation: Run submitted/executed, aber kein submitted_confirmation Event
 * - partial_execution_mismatch: Run partially_executed, unreconciled Items vorhanden
 * - manual_review_required: Run hat exception-Status, manuelle Prüfung empfohlen
 */
function deriveExceptionsForRun(
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[],
  reconciliationSummary: ReconciliationRunSummary,
  hasUnmatchedFeedback?: boolean
): VendorPaymentRunException[] {
  const exceptions: VendorPaymentRunException[] = [];
  const s = reconciliationSummary;
  const includedItems = items.filter(
    (i) => i.itemStatus === "included" || i.itemStatus === "exported"
  );

  for (const item of includedItems) {
    const itemSummary = s.items.find((it) => it.itemId === item.id);
    if (item.executionStatus === "failed") {
      exceptions.push({
        code: "item_failed",
        severity: "blocker",
        runId: run.id,
        runItemId: item.id,
        labelKey: VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS.item_failed,
        referenceFields: { failureReason: item.failureReason },
      });
    } else if (itemSummary?.lastOutcome === "failed") {
      exceptions.push({
        code: "item_failed",
        severity: "blocker",
        runId: run.id,
        runItemId: item.id,
        labelKey: VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS.item_failed,
      });
    }
    if (itemSummary?.lastOutcome === "returned") {
      exceptions.push({
        code: "item_returned",
        severity: "blocker",
        runId: run.id,
        runItemId: item.id,
        labelKey: VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS.item_returned,
      });
    }
  }

  if (hasUnmatchedFeedback) {
    exceptions.push({
      code: "unmatched_feedback",
      severity: "blocker",
      runId: run.id,
      runItemId: null,
      labelKey: VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS.unmatched_feedback,
    });
  }

  const executionSubmitted =
    run.executionStatus === "submitted" ||
    run.executionStatus === "partially_executed" ||
    run.executionStatus === "executed";
  if (executionSubmitted && !s.hasSubmissionConfirmation) {
    exceptions.push({
      code: "missing_submission_confirmation",
      severity: "warning",
      runId: run.id,
      runItemId: null,
      labelKey: VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS.missing_submission_confirmation,
    });
  }

  if (
    run.executionStatus === "partially_executed" &&
    s.unreconciledCount > 0
  ) {
    exceptions.push({
      code: "partial_execution_mismatch",
      severity: "blocker",
      runId: run.id,
      runItemId: null,
      labelKey: VENDOR_PAYMENT_RUN_EXCEPTION_LABEL_KEYS.partial_execution_mismatch,
    });
  }

  return exceptions;
}

/**
 * VPCR-02: Loader – liefert Exception-Liste für einen Run.
 */
export async function loadVendorPaymentRunExceptions(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  run: VendorPaymentRun,
  items: VendorPaymentRunItem[],
  reconciliationSummary: ReconciliationRunSummary,
  hasUnmatchedFeedback?: boolean
): Promise<VendorPaymentRunException[]> {
  return deriveExceptionsForRun(
    run,
    items,
    reconciliationSummary,
    hasUnmatchedFeedback
  );
}

/**
 * VPCR-02: Tenantweite Worklist – offene Ausnahmen run-übergreifend.
 */
export async function listVendorPaymentRunExceptionsForTenant(
  supabase: SupabaseClient,
  tenantId: string,
  options?: { bankAccountId?: string; onlyBlockers?: boolean }
): Promise<Array<VendorPaymentRunException & { runNumber: string; bankAccountLabel?: string }>> {
  let runsQuery = supabase
    .from("vendor_payment_runs")
    .select("*")
    .eq("tenant_id", tenantId)
    .neq("status", "cancelled");

  if (options?.bankAccountId) {
    runsQuery = runsQuery.eq("bank_account_id", options.bankAccountId);
  }

  const { data: runsData } = await runsQuery;

  if (!runsData || runsData.length === 0) {
    return [];
  }

  const runIds = runsData.map((r) => (r as { id: string }).id);
  const [itemsData, eventsData] = await Promise.all([
    supabase
      .from("vendor_payment_run_items")
      .select("*")
      .in("run_id", runIds)
      .eq("tenant_id", tenantId),
    supabase
      .from("vendor_payment_run_reconciliation_events")
      .select("*")
      .in("run_id", runIds)
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true }),
  ]);

  const itemsByRun = new Map<string, unknown[]>();
  for (const i of itemsData.data ?? []) {
    const row = i as { run_id: string };
    const list = itemsByRun.get(row.run_id) ?? [];
    list.push(i);
    itemsByRun.set(row.run_id, list);
  }

  const eventsByRun = new Map<string, unknown[]>();
  for (const e of eventsData.data ?? []) {
    const row = e as { run_id: string };
    const list = eventsByRun.get(row.run_id) ?? [];
    list.push(e);
    eventsByRun.set(row.run_id, list);
  }

  const allExceptions: Array<
    VendorPaymentRunException & { runNumber: string; bankAccountLabel?: string }
  > = [];

  for (const r of runsData) {
    const row = r as {
      id: string;
      run_number: string;
      bank_account_id: string;
      status: string;
      execution_status: string;
      [key: string]: unknown;
    };
    const run: VendorPaymentRun = mapRunRow(row);
    const rawItems = itemsByRun.get(row.id) ?? [];
    const items = rawItems.map((r) => mapItemRow(r as Record<string, unknown>));
    const rawEvents = eventsByRun.get(row.id) ?? [];
    const itemIds = items.map((i) => i.id);
    const summary = buildReconciliationSummaryFromEvents(row.id, rawEvents, itemIds);
    const exceptions = deriveExceptionsForRun(run, items, summary, false);

    const filtered = options?.onlyBlockers
      ? exceptions.filter((e) => e.severity === "blocker")
      : exceptions;

    for (const ex of filtered) {
      allExceptions.push({
        ...ex,
        runNumber: row.run_number,
        bankAccountLabel: undefined,
      });
    }
  }

  return allExceptions;
}

function mapRunRow(row: Record<string, unknown>): VendorPaymentRun {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    runNumber: row.run_number as string,
    status: row.status as VendorPaymentRun["status"],
    bankAccountId: row.bank_account_id as string,
    exportProfileCode: row.export_profile_code as string | null,
    executionPurpose: (row.execution_purpose as VendorPaymentRun["executionPurpose"]) ?? "vendor_payments",
    currencyCode: row.currency_code as string,
    createdBy: row.created_by as string | null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    exportedAt: row.exported_at as string | null,
    cancelledAt: row.cancelled_at as string | null,
    validationSummaryJson: row.validation_summary_json,
    notes: row.notes as string | null,
    submittedAt: row.submitted_at as string | null,
    submittedBy: row.submitted_by as string | null,
    executionStatus: row.execution_status as VendorPaymentRunExecutionStatus,
    executionReference: row.execution_reference as string | null,
    executionNote: row.execution_note as string | null,
    lockedAt: row.locked_at as string | null,
    executionDate: row.execution_date as string | null,
    approvalStatus: row.approval_status as VendorPaymentRun["approvalStatus"],
    bankSubmissionStatus: row.bank_submission_status as VendorPaymentRun["bankSubmissionStatus"],
    submissionReference: row.submission_reference as string | null,
    submittedNote: row.submitted_note as string | null,
    manualClosedAt: row.manual_closed_at as string | null ?? null,
    manualClosedBy: row.manual_closed_by as string | null ?? null,
    manualCloseResolutionNote: row.manual_close_resolution_note as string | null ?? null,
    finalizedAt: row.finalized_at as string | null ?? null,
    finalizedBy: row.finalized_by as string | null ?? null,
    finalizationNote: row.finalization_note as string | null ?? null,
  };
}

function mapItemRow(row: Record<string, unknown>): VendorPaymentRunItem {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    runId: row.run_id as string,
    sourceType: row.source_type as VendorPaymentRunItem["sourceType"],
    sourceId: row.source_id as string | null,
    payeeVendorId: row.payee_vendor_id as string,
    amountGross: Number(row.amount_gross),
    currencyCode: row.currency_code as string,
    paymentReference: row.payment_reference as string | null,
    remittanceText: row.remittance_text as string | null,
    itemStatus: row.item_status as VendorPaymentRunItem["itemStatus"],
    snapshotJson: row.snapshot_json,
    createdAt: row.created_at as string,
    executionStatus: row.execution_status as VendorPaymentRunItemExecutionStatus,
    executedAt: row.executed_at as string | null,
    executionReference: row.execution_reference as string | null,
    failureReason: row.failure_reason as string | null,
    reversedAt: row.reversed_at as string | null,
    reversalReason: row.reversal_reason as string | null,
  };
}

const ITEM_OUTCOME_TYPES = ["booking_confirmed", "booking_failed", "booking_rejected", "booking_returned"];
const RECONCILIATION_OUTCOME_PRIORITY: Record<string, number> = {
  booking_returned: 4,
  booking_rejected: 3,
  booking_failed: 3,
  booking_confirmed: 2,
  unreconciled: 1,
};

function buildReconciliationSummaryFromEvents(
  runId: string,
  rawEvents: unknown[],
  itemIds: string[]
): ReconciliationRunSummary {
  const events = rawEvents as Array<{
    run_item_id: string | null;
    event_type: string;
    created_at: string;
  }>;
  const submissionEvents = events.filter((e) => e.event_type === "submitted_confirmation");
  const itemOutcomeEvents = events.filter(
    (e) => e.run_item_id && ITEM_OUTCOME_TYPES.includes(e.event_type)
  );
  const itemSummaries: ReconciliationItemSummary[] = itemIds.map((itemId) => {
    const itemEvents = itemOutcomeEvents.filter(
      (e) => e.run_item_id === itemId
    ) as Array<{ event_type: string; created_at: string }>;
    let lastOutcome: ReconciliationItemSummary["lastOutcome"] = "unreconciled";
    let lastEventAt: string | null = null;
    let maxPriority = 0;
    for (const e of itemEvents) {
      const p = RECONCILIATION_OUTCOME_PRIORITY[e.event_type] ?? 0;
      if (p > maxPriority || (p === maxPriority && e.created_at > (lastEventAt ?? ""))) {
        maxPriority = p;
        lastEventAt = e.created_at;
        if (e.event_type === "booking_confirmed") lastOutcome = "confirmed";
        else if (e.event_type === "booking_failed") lastOutcome = "failed";
        else if (e.event_type === "booking_rejected") lastOutcome = "rejected";
        else if (e.event_type === "booking_returned") lastOutcome = "returned";
      }
    }
    return {
      itemId,
      lastOutcome,
      lastEventAt,
      confirmedCount: itemEvents.filter((e) => e.event_type === "booking_confirmed").length,
      failedCount: itemEvents.filter((e) => e.event_type === "booking_failed").length,
      rejectedCount: itemEvents.filter((e) => e.event_type === "booking_rejected").length,
      returnedCount: itemEvents.filter((e) => e.event_type === "booking_returned").length,
      events: [],
    };
  });
  const unreconciledCount = itemSummaries.filter((s) => s.lastOutcome === "unreconciled").length;
  return {
    runId,
    hasSubmissionConfirmation: submissionEvents.length > 0,
    lastSubmissionConfirmationAt:
      submissionEvents.length > 0 ? submissionEvents[submissionEvents.length - 1]!.created_at : null,
    confirmedCount: itemOutcomeEvents.filter((e) => e.event_type === "booking_confirmed").length,
    failedCount: itemOutcomeEvents.filter((e) => e.event_type === "booking_failed").length,
    rejectedCount: itemOutcomeEvents.filter((e) => e.event_type === "booking_rejected").length,
    returnedCount: itemOutcomeEvents.filter((e) => e.event_type === "booking_returned").length,
    unreconciledCount,
    items: itemSummaries,
    events: [],
  };
}
