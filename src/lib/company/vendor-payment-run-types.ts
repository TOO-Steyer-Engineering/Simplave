/**
 * VPER-02: Strikte Typen und Parser für Vendor Payment Runs.
 */

/** Status für vendor_payment_runs. */
export const VENDOR_PAYMENT_RUN_STATUSES = [
  "draft",
  "validated",
  "exported",
  "cancelled",
] as const;
export type VendorPaymentRunStatus = (typeof VENDOR_PAYMENT_RUN_STATUSES)[number];

/** Status für vendor_payment_run_items. */
export const VENDOR_PAYMENT_RUN_ITEM_STATUSES = [
  "included",
  "skipped",
  "exported",
  "cancelled",
] as const;
export type VendorPaymentRunItemStatus = (typeof VENDOR_PAYMENT_RUN_ITEM_STATUSES)[number];

/** Execution purpose. */
export const EXECUTION_PURPOSES = ["vendor_payments"] as const;
export type ExecutionPurpose = (typeof EXECUTION_PURPOSES)[number];

/** source_type für run items. */
export const VENDOR_PAYMENT_ITEM_SOURCE_TYPES = [
  "manual",
  "invoice",
  "credit_note",
  "order",
] as const;
export type VendorPaymentItemSourceType = (typeof VENDOR_PAYMENT_ITEM_SOURCE_TYPES)[number];

export function isVendorPaymentRunStatus(v: string | null | undefined): v is VendorPaymentRunStatus {
  return v != null && (VENDOR_PAYMENT_RUN_STATUSES as readonly string[]).includes(v);
}

export function isVendorPaymentRunItemStatus(v: string | null | undefined): v is VendorPaymentRunItemStatus {
  return v != null && (VENDOR_PAYMENT_RUN_ITEM_STATUSES as readonly string[]).includes(v);
}

export function isExecutionPurpose(v: string | null | undefined): v is ExecutionPurpose {
  return v != null && (EXECUTION_PURPOSES as readonly string[]).includes(v);
}

export function isVendorPaymentItemSourceType(v: string | null | undefined): v is VendorPaymentItemSourceType {
  return v != null && (VENDOR_PAYMENT_ITEM_SOURCE_TYPES as readonly string[]).includes(v);
}

export function parseVendorPaymentRunStatus(v: string | null | undefined): VendorPaymentRunStatus | null {
  if (v == null || String(v).trim() === "") return null;
  return isVendorPaymentRunStatus(v) ? v : null;
}

export function parseVendorPaymentRunItemStatus(v: string | null | undefined): VendorPaymentRunItemStatus | null {
  if (v == null || String(v).trim() === "") return null;
  return isVendorPaymentRunItemStatus(v) ? v : null;
}

export function parseExecutionPurpose(v: string | null | undefined): ExecutionPurpose | null {
  if (v == null || String(v).trim() === "") return null;
  return isExecutionPurpose(v) ? v : null;
}

export function parseVendorPaymentItemSourceType(v: string | null | undefined): VendorPaymentItemSourceType | null {
  if (v == null || String(v).trim() === "") return null;
  return isVendorPaymentItemSourceType(v) ? v : null;
}

/** Erlaubte Status-Übergänge. */
export const ALLOWED_RUN_STATUS_TRANSITIONS: Record<VendorPaymentRunStatus, VendorPaymentRunStatus[]> = {
  draft: ["validated", "cancelled"],
  validated: ["exported", "cancelled"],
  exported: [],
  cancelled: [],
};

export function canTransitionRunStatus(
  from: VendorPaymentRunStatus,
  to: VendorPaymentRunStatus
): boolean {
  return ALLOWED_RUN_STATUS_TRANSITIONS[from].includes(to);
}

/** VPSR-03: Approval gate status. */
export const EXPORT_APPROVAL_STATUSES = [
  "not_required",
  "pending",
  "approved",
  "rejected",
] as const;
export type ExportApprovalStatus = (typeof EXPORT_APPROVAL_STATUSES)[number];

/** VPSR-04: Bank submission status – submitted_manually only, no real Bank API. */
export const BANK_SUBMISSION_STATUSES = [
  "not_submitted",
  "submitted_manually",
] as const;
export type BankSubmissionStatus = (typeof BANK_SUBMISSION_STATUSES)[number];

export type VendorPaymentRun = {
  id: string;
  tenantId: string;
  runNumber: string;
  status: VendorPaymentRunStatus;
  bankAccountId: string;
  exportProfileCode: string | null;
  executionPurpose: ExecutionPurpose;
  currencyCode: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  exportedAt: string | null;
  cancelledAt: string | null;
  validationSummaryJson: unknown;
  notes: string | null;
  /** VPEL-01: Execution lifecycle. */
  submittedAt: string | null;
  submittedBy: string | null;
  executionStatus: VendorPaymentRunExecutionStatus;
  executionReference: string | null;
  executionNote: string | null;
  lockedAt: string | null;
  /** VPSR: SEPA production readiness. */
  executionDate: string | null;
  approvalStatus: ExportApprovalStatus;
  bankSubmissionStatus: BankSubmissionStatus;
  submissionReference: string | null;
  submittedNote: string | null;
  /** VPCR-03: Manual closure metadata. */
  manualClosedAt: string | null;
  manualClosedBy: string | null;
  manualCloseResolutionNote: string | null;
  /** VPFO-02: Finalization metadata. */
  finalizedAt: string | null;
  finalizedBy: string | null;
  finalizationNote: string | null;
};

export type VendorPaymentRunItem = {
  id: string;
  tenantId: string;
  runId: string;
  sourceType: VendorPaymentItemSourceType;
  sourceId: string | null;
  payeeVendorId: string;
  amountGross: number;
  currencyCode: string;
  paymentReference: string | null;
  remittanceText: string | null;
  itemStatus: VendorPaymentRunItemStatus;
  snapshotJson: unknown;
  createdAt: string;
  /** VPEL-01: Execution tracking. */
  executionStatus: VendorPaymentRunItemExecutionStatus;
  executedAt: string | null;
  executionReference: string | null;
  failureReason: string | null;
  reversedAt: string | null;
  reversalReason: string | null;
};

export type ValidationSummary = {
  ok: boolean;
  errors: string[];
  warnings: string[];
  itemResults?: { itemId: string; ok: boolean; error?: string }[];
};

/** VPSO-01: Export-Contract – strikt typisiert, keine Freitexttypen. */
export const EXPORT_ARTIFACT_TYPES = [
  "internal_json_v1",
  "sepa_credit_transfer_pain_001_001_03_prepared",
] as const;
export type ExportArtifactType = (typeof EXPORT_ARTIFACT_TYPES)[number];

export function isExportArtifactType(v: string | null | undefined): v is ExportArtifactType {
  return v != null && (EXPORT_ARTIFACT_TYPES as readonly string[]).includes(v);
}

export function parseExportArtifactType(v: string | null | undefined): ExportArtifactType | null {
  if (v == null || String(v).trim() === "") return null;
  return isExportArtifactType(v) ? v : null;
}

/** VPEL-01: Run execution lifecycle – separate from business status. */
export const VENDOR_PAYMENT_RUN_EXECUTION_STATUSES = [
  "not_submitted",
  "submitted",
  "partially_executed",
  "executed",
  "failed",
  "reversed",
] as const;
export type VendorPaymentRunExecutionStatus = (typeof VENDOR_PAYMENT_RUN_EXECUTION_STATUSES)[number];

/** VPEL-01: Per-item execution status. */
export const VENDOR_PAYMENT_RUN_ITEM_EXECUTION_STATUSES = [
  "pending",
  "submitted",
  "executed",
  "failed",
  "reversed",
] as const;
export type VendorPaymentRunItemExecutionStatus = (typeof VENDOR_PAYMENT_RUN_ITEM_EXECUTION_STATUSES)[number];

export function isVendorPaymentRunExecutionStatus(v: string | null | undefined): v is VendorPaymentRunExecutionStatus {
  return v != null && (VENDOR_PAYMENT_RUN_EXECUTION_STATUSES as readonly string[]).includes(v);
}

export function isVendorPaymentRunItemExecutionStatus(v: string | null | undefined): v is VendorPaymentRunItemExecutionStatus {
  return v != null && (VENDOR_PAYMENT_RUN_ITEM_EXECUTION_STATUSES as readonly string[]).includes(v);
}

export function parseVendorPaymentRunExecutionStatus(v: string | null | undefined): VendorPaymentRunExecutionStatus | null {
  if (v == null || String(v).trim() === "") return null;
  return isVendorPaymentRunExecutionStatus(v) ? v : null;
}

export function parseVendorPaymentRunItemExecutionStatus(v: string | null | undefined): VendorPaymentRunItemExecutionStatus | null {
  if (v == null || String(v).trim() === "") return null;
  return isVendorPaymentRunItemExecutionStatus(v) ? v : null;
}

export type VendorPaymentRunExport = {
  id: string;
  tenantId: string;
  runId: string;
  bankAccountId: string;
  exportArtifactType: ExportArtifactType;
  exportArtifactVersion: string;
  exportFileName: string;
  exportGeneratedAt: string;
  exportGeneratedBy: string | null;
  exportChecksumSha256: string | null;
  exportPayloadMetadata: Record<string, unknown>;
  createdAt: string;
  /** VPSR-03: Approval gate – required for final pain.001 download. */
  approvalStatus: ExportApprovalStatus;
  isReleased: boolean;
  artifactVersion: string;
};
