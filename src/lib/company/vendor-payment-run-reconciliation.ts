/**
 * VPBR-03: Reconciliation service for vendor payment runs.
 * Loaders, summaries, create with tenant/run validation.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type ReconciliationSourceType,
  type ReconciliationEventType,
  type VendorPaymentRunReconciliationEvent,
  type ReconciliationItemSummary,
  type ReconciliationRunSummary,
  RECONCILIATION_SOURCE_TYPES,
  ITEM_OUTCOME_EVENT_TYPES,
  RUN_LEVEL_EVENT_TYPES,
  isItemOutcomeEventType,
  isRunLevelEventType,
  RECONCILIATION_OUTCOME_PRIORITY,
  VPBR_REASON_CODES,
} from "./vendor-payment-run-reconciliation-types";

type DbRow = {
  id: string;
  tenant_id: string;
  run_id: string;
  run_item_id: string | null;
  export_artifact_id: string | null;
  source_type: string;
  event_type: string;
  external_reference: string | null;
  bank_reference: string | null;
  value_date: string | null;
  booking_date: string | null;
  amount: number | null;
  currency_code: string | null;
  raw_payload: unknown;
  note: string | null;
  created_at: string;
  created_by: string | null;
};

function mapRow(row: DbRow): VendorPaymentRunReconciliationEvent {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    runId: row.run_id,
    runItemId: row.run_item_id,
    exportArtifactId: row.export_artifact_id,
    sourceType: row.source_type as ReconciliationSourceType,
    eventType: row.event_type as ReconciliationEventType,
    externalReference: row.external_reference,
    bankReference: row.bank_reference,
    valueDate: row.value_date,
    bookingDate: row.booking_date,
    amount: row.amount != null ? Number(row.amount) : null,
    currencyCode: row.currency_code,
    rawPayload: row.raw_payload as Record<string, unknown> | null,
    note: row.note,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

/** Load all reconciliation events for a run (tenant-safe). */
export async function loadReconciliationEventsForRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string
): Promise<VendorPaymentRunReconciliationEvent[]> {
  const { data, error } = await supabase
    .from("vendor_payment_run_reconciliation_events")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("run_id", runId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => mapRow(r as DbRow));
}

/** Derive item summary with last outcome by priority. */
function deriveItemSummary(
  itemId: string,
  events: VendorPaymentRunReconciliationEvent[]
): ReconciliationItemSummary {
  const itemEvents = events.filter((e) => e.runItemId === itemId && isItemOutcomeEventType(e.eventType));
  if (itemEvents.length === 0) {
    return {
      itemId,
      lastOutcome: "unreconciled",
      lastEventAt: null,
      confirmedCount: 0,
      failedCount: 0,
      rejectedCount: 0,
      returnedCount: 0,
      events: [],
    };
  }
  const confirmedCount = itemEvents.filter((e) => e.eventType === "booking_confirmed").length;
  const failedCount = itemEvents.filter((e) => e.eventType === "booking_failed").length;
  const rejectedCount = itemEvents.filter((e) => e.eventType === "booking_rejected").length;
  const returnedCount = itemEvents.filter((e) => e.eventType === "booking_returned").length;
  let lastOutcome: ReconciliationItemSummary["lastOutcome"] = "unreconciled";
  let lastEventAt: string | null = null;
  let maxPriority = 0;
  for (const e of itemEvents) {
    const p = RECONCILIATION_OUTCOME_PRIORITY[e.eventType] ?? 0;
    if (p > maxPriority || (p === maxPriority && (e.createdAt ?? "") > (lastEventAt ?? ""))) {
      maxPriority = p;
      lastEventAt = e.createdAt;
      if (e.eventType === "booking_confirmed") lastOutcome = "confirmed";
      else if (e.eventType === "booking_failed") lastOutcome = "failed";
      else if (e.eventType === "booking_rejected") lastOutcome = "rejected";
      else if (e.eventType === "booking_returned") lastOutcome = "returned";
    }
  }
  return {
    itemId,
    lastOutcome,
    lastEventAt,
    confirmedCount,
    failedCount,
    rejectedCount,
    returnedCount,
    events: itemEvents,
  };
}

/** Build run summary with item summaries and counts. */
export async function getReconciliationRunSummary(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  itemIds: string[]
): Promise<ReconciliationRunSummary> {
  const events = await loadReconciliationEventsForRun(supabase, tenantId, runId);
  const submissionEvents = events.filter((e) => e.eventType === "submitted_confirmation");
  const hasSubmissionConfirmation = submissionEvents.length > 0;
  const lastSubmissionConfirmationAt = submissionEvents.length > 0
    ? submissionEvents[submissionEvents.length - 1]!.createdAt
    : null;

  const itemOutcomeEvents = events.filter((e) => e.runItemId != null && isItemOutcomeEventType(e.eventType));
  const confirmedCount = itemOutcomeEvents.filter((e) => e.eventType === "booking_confirmed").length;
  const failedCount = itemOutcomeEvents.filter((e) => e.eventType === "booking_failed").length;
  const rejectedCount = itemOutcomeEvents.filter((e) => e.eventType === "booking_rejected").length;
  const returnedCount = itemOutcomeEvents.filter((e) => e.eventType === "booking_returned").length;

  const itemSummaries: ReconciliationItemSummary[] = itemIds.map((id) =>
    deriveItemSummary(id, events)
  );
  const reconciledSet = new Set(
    itemSummaries.filter((s) => s.lastOutcome !== "unreconciled").map((s) => s.itemId)
  );
  const unreconciledCount = itemIds.filter((id) => !reconciledSet.has(id)).length;

  return {
    runId,
    hasSubmissionConfirmation,
    lastSubmissionConfirmationAt,
    confirmedCount,
    failedCount,
    rejectedCount,
    returnedCount,
    unreconciledCount,
    items: itemSummaries,
    events,
  };
}

export type CreateReconciliationEventInput = {
  runId: string;
  runItemId?: string | null;
  exportArtifactId?: string | null;
  sourceType: ReconciliationSourceType;
  eventType: ReconciliationEventType;
  externalReference?: string | null;
  bankReference?: string | null;
  valueDate?: string | null;
  bookingDate?: string | null;
  amount?: number | null;
  currencyCode?: string | null;
  rawPayload?: Record<string, unknown> | null;
  note?: string | null;
  createdBy?: string | null;
};

/** Create reconciliation event with strict tenant/run validation. */
export async function createReconciliationEvent(
  supabase: SupabaseClient,
  tenantId: string,
  input: CreateReconciliationEventInput
): Promise<
  | { ok: true; event: VendorPaymentRunReconciliationEvent }
  | { ok: false; error: string }
> {
  if (!(RECONCILIATION_SOURCE_TYPES as readonly string[]).includes(input.sourceType)) {
    return { ok: false, error: VPBR_REASON_CODES.invalidReconciliationEventType };
  }
  const eventTypes = [...ITEM_OUTCOME_EVENT_TYPES, ...RUN_LEVEL_EVENT_TYPES];
  if (!eventTypes.includes(input.eventType as ReconciliationEventType)) {
    return { ok: false, error: VPBR_REASON_CODES.invalidReconciliationEventType };
  }

  const runItemId = (() => {
    if (isItemOutcomeEventType(input.eventType as ReconciliationEventType)) {
      if (!input.runItemId?.trim()) return null;
      return input.runItemId.trim();
    }
    return null;
  })();
  if (isItemOutcomeEventType(input.eventType as ReconciliationEventType) && !runItemId) {
    return { ok: false, error: VPBR_REASON_CODES.reconciliationItemRequired };
  }

  const { data: run } = await supabase
    .from("vendor_payment_runs")
    .select("id, tenant_id")
    .eq("id", input.runId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (!run) return { ok: false, error: VPBR_REASON_CODES.reconciliationRunMismatch };

  if (runItemId) {
    const { data: item } = await supabase
      .from("vendor_payment_run_items")
      .select("id")
      .eq("id", runItemId)
      .eq("run_id", input.runId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (!item) return { ok: false, error: VPBR_REASON_CODES.reconciliationRunMismatch };
  }

  const { data, error } = await supabase
    .from("vendor_payment_run_reconciliation_events")
    .insert({
      tenant_id: tenantId,
      run_id: input.runId,
      run_item_id: runItemId,
      export_artifact_id: input.exportArtifactId ?? null,
      source_type: input.sourceType,
      event_type: input.eventType,
      external_reference: input.externalReference?.trim() || null,
      bank_reference: input.bankReference?.trim() || null,
      value_date: input.valueDate?.trim() || null,
      booking_date: input.bookingDate?.trim() || null,
      amount: input.amount ?? null,
      currency_code: input.currencyCode?.trim() || null,
      raw_payload: input.rawPayload ?? null,
      note: input.note?.trim() || null,
      created_by: input.createdBy ?? null,
    })
    .select()
    .single();
  if (error) return { ok: false, error: error.message };
  return { ok: true, event: mapRow(data as DbRow) };
}
