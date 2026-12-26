/**
 * VPBR-02: Reconciliation types and priority rules.
 * Bank feedback, manual confirmations – strictly typed.
 */

/** VPBR-01: source_type. VPBI: bank_feedback_import für internen JSON-Import. */
export const RECONCILIATION_SOURCE_TYPES = [
  "manual",
  "bank_file_import",
  "internal_correction",
  "bank_feedback_import",
] as const;
export type ReconciliationSourceType = (typeof RECONCILIATION_SOURCE_TYPES)[number];

/** VPBR-01: event_type. */
export const RECONCILIATION_EVENT_TYPES = [
  "submitted_confirmation",
  "booking_confirmed",
  "booking_failed",
  "booking_rejected",
  "booking_returned",
  "reconciliation_note",
] as const;
export type ReconciliationEventType = (typeof RECONCILIATION_EVENT_TYPES)[number];

/** Item-level outcome events (require run_item_id). */
export const ITEM_OUTCOME_EVENT_TYPES: readonly ReconciliationEventType[] = [
  "booking_confirmed",
  "booking_failed",
  "booking_rejected",
  "booking_returned",
];

/** Run-level events (no run_item_id required). */
export const RUN_LEVEL_EVENT_TYPES: readonly ReconciliationEventType[] = [
  "submitted_confirmation",
  "reconciliation_note",
];

export function isItemOutcomeEventType(
  e: ReconciliationEventType
): e is (typeof ITEM_OUTCOME_EVENT_TYPES)[number] {
  return ITEM_OUTCOME_EVENT_TYPES.includes(e);
}

export function isRunLevelEventType(
  e: ReconciliationEventType
): e is (typeof RUN_LEVEL_EVENT_TYPES)[number] {
  return RUN_LEVEL_EVENT_TYPES.includes(e);
}

/**
 * Priority rules for derived outcome (higher = stronger).
 * returned > rejected/failed > confirmed > unreconciled
 */
export const RECONCILIATION_OUTCOME_PRIORITY: Record<string, number> = {
  booking_returned: 4,
  booking_rejected: 3,
  booking_failed: 3,
  booking_confirmed: 2,
  unreconciled: 1,
};

export type VendorPaymentRunReconciliationEvent = {
  id: string;
  tenantId: string;
  runId: string;
  runItemId: string | null;
  exportArtifactId: string | null;
  sourceType: ReconciliationSourceType;
  eventType: ReconciliationEventType;
  externalReference: string | null;
  bankReference: string | null;
  valueDate: string | null;
  bookingDate: string | null;
  amount: number | null;
  currencyCode: string | null;
  rawPayload: Record<string, unknown> | null;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
};

export type ReconciliationItemSummary = {
  itemId: string;
  lastOutcome: "confirmed" | "failed" | "rejected" | "returned" | "unreconciled";
  lastEventAt: string | null;
  confirmedCount: number;
  failedCount: number;
  rejectedCount: number;
  returnedCount: number;
  events: VendorPaymentRunReconciliationEvent[];
};

export type ReconciliationRunSummary = {
  runId: string;
  hasSubmissionConfirmation: boolean;
  lastSubmissionConfirmationAt: string | null;
  confirmedCount: number;
  failedCount: number;
  rejectedCount: number;
  returnedCount: number;
  unreconciledCount: number;
  items: ReconciliationItemSummary[];
  events: VendorPaymentRunReconciliationEvent[];
};

/**
 * submitted_confirmation is NOT an executed substitute.
 * It documents that the submission was confirmed; execution is separate.
 */
export const VPBR_REASON_CODES = {
  invalidReconciliationEventType: "invalidReconciliationEventType",
  reconciliationRunMismatch: "reconciliationRunMismatch",
  reconciliationItemRequired: "reconciliationItemRequired",
  reconciliationImportInvalid: "reconciliationImportInvalid",
} as const;
