/**
 * P42d: Central attachment policy engine.
 * Declarative per-document-type rules for allowed actions, lifecycle locks,
 * file type/size constraints and max counts.
 */

import type {
  AttachmentActionKind,
  AttachmentPolicyDecision,
  AttachmentPolicyErrorCode,
  AttachmentLifecycleLock,
  AttachmentDocumentContext,
} from "./attachment-action-types";
import type { AttachmentCategoryCode } from "./attachment-category-types";
import { isAttachmentCategoryAllowed, getDefaultAttachmentCategory } from "./attachment-category-rules";

export type AttachmentPolicyConfig = {
  allowedMimeTypes: Set<string>;
  maxFileSizeBytes: number;
  maxAttachmentCount: number | null;
  lifecycleLocks: AttachmentLifecycleLock[];
};

const STANDARD_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/markdown",
]);

const TASK_ATTACHMENT_MIME_TYPES = new Set([
  ...STANDARD_MIME_TYPES,
  "image/heic",
  "image/heif",
  "text/plain",
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALL_ACTIONS: AttachmentActionKind[] = ["upload", "replace", "remove", "reorder"];
const READ_ONLY: AttachmentActionKind[] = [];

const STANDARD_LIFECYCLE_LOCKS: AttachmentLifecycleLock[] = [
  { status: "draft", allowedActions: ALL_ACTIONS },
  // Offene Auftragsbestätigung: Kundenbestellung u. ä. lässt sich noch anhängen.
  { status: "open", allowedActions: ALL_ACTIONS },
  { status: "finalized", allowedActions: READ_ONLY },
  { status: "confirmed", allowedActions: READ_ONLY },
  { status: "void", allowedActions: READ_ONLY },
  { status: "sent", allowedActions: READ_ONLY },
  { status: "paid", allowedActions: READ_ONLY },
  { status: "submitted", allowedActions: ["upload", "replace", "remove", "reorder"] },
  { status: "approved", allowedActions: READ_ONLY },
  { status: "completed", allowedActions: READ_ONLY },
  { status: "cancelled", allowedActions: READ_ONLY },
];

const STANDARD_POLICY: AttachmentPolicyConfig = {
  allowedMimeTypes: STANDARD_MIME_TYPES,
  maxFileSizeBytes: MAX_FILE_SIZE,
  maxAttachmentCount: null,
  lifecycleLocks: STANDARD_LIFECYCLE_LOCKS,
};

const POLICY_MAP: Record<string, AttachmentPolicyConfig> = {
  payment_confirmation: STANDARD_POLICY,
  receipt: STANDARD_POLICY,
  expense_receipt: STANDARD_POLICY,
  dunning: STANDARD_POLICY,
  delivery_note: STANDARD_POLICY,
  proforma_invoice: STANDARD_POLICY,
  invoice: STANDARD_POLICY,
  offer: STANDARD_POLICY,
  order: STANDARD_POLICY,
  credit_note: STANDARD_POLICY,
  tenant_task: {
    ...STANDARD_POLICY,
    allowedMimeTypes: TASK_ATTACHMENT_MIME_TYPES,
    lifecycleLocks: [
      { status: "done", allowedActions: READ_ONLY },
      { status: "cancelled", allowedActions: READ_ONLY },
    ],
  },
};

export function getAttachmentPolicyForDocumentType(
  documentType: string
): AttachmentPolicyConfig {
  return POLICY_MAP[documentType] ?? STANDARD_POLICY;
}

export function evaluateAttachmentActionPolicy(
  ctx: AttachmentDocumentContext,
  action: AttachmentActionKind,
  fileMimeType?: string,
  fileSizeBytes?: number,
  currentAttachmentCount?: number
): AttachmentPolicyDecision {
  const policy = getAttachmentPolicyForDocumentType(ctx.documentType);

  const lock = policy.lifecycleLocks.find((l) => l.status === ctx.documentStatus);
  let allowed: boolean;
  if (lock) {
    allowed = lock.allowedActions.includes(action);
  } else if (ctx.documentType === "tenant_task") {
    allowed = ALL_ACTIONS.includes(action);
  } else {
    allowed = false;
  }
  if (!allowed) {
    return { allowed: false, reason: "action_locked" };
  }

  if ((action === "upload" || action === "replace") && fileMimeType) {
    if (!policy.allowedMimeTypes.has(fileMimeType)) {
      return { allowed: false, reason: "invalid_type" };
    }
  }

  if ((action === "upload" || action === "replace") && fileSizeBytes !== undefined) {
    if (fileSizeBytes > policy.maxFileSizeBytes) {
      return { allowed: false, reason: "file_too_large" };
    }
  }

  if (
    action === "upload" &&
    policy.maxAttachmentCount !== null &&
    currentAttachmentCount !== undefined &&
    currentAttachmentCount >= policy.maxAttachmentCount
  ) {
    return { allowed: false, reason: "max_count_reached" };
  }

  return { allowed: true, reason: null };
}

export function isAttachmentActionAllowed(
  ctx: AttachmentDocumentContext,
  action: AttachmentActionKind
): boolean {
  return evaluateAttachmentActionPolicy(ctx, action).allowed;
}

export function validateAttachmentUpload(
  documentType: string,
  mimeType: string,
  sizeBytes: number
): AttachmentPolicyDecision {
  const policy = getAttachmentPolicyForDocumentType(documentType);

  if (!policy.allowedMimeTypes.has(mimeType)) {
    return { allowed: false, reason: "invalid_type" };
  }
  if (sizeBytes > policy.maxFileSizeBytes) {
    return { allowed: false, reason: "file_too_large" };
  }
  return { allowed: true, reason: null };
}

export function getAllowedActionsForStatus(
  documentType: string,
  status: string
): AttachmentActionKind[] {
  const policy = getAttachmentPolicyForDocumentType(documentType);
  const lock = policy.lifecycleLocks.find((l) => l.status === status);
  if (lock) return [...lock.allowedActions];
  if (documentType === "tenant_task") return [...ALL_ACTIONS];
  return [];
}

export function validateAttachmentCategory(
  documentType: string,
  category: string | null
): AttachmentPolicyDecision {
  if (!category) return { allowed: true, reason: null };
  if (!isAttachmentCategoryAllowed(documentType, category as AttachmentCategoryCode)) {
    return { allowed: false, reason: "invalid_category" };
  }
  return { allowed: true, reason: null };
}

export function resolveUploadCategory(
  documentType: string,
  providedCategory: string | null
): AttachmentCategoryCode {
  if (providedCategory && isAttachmentCategoryAllowed(documentType, providedCategory as AttachmentCategoryCode)) {
    return providedCategory as AttachmentCategoryCode;
  }
  return getDefaultAttachmentCategory(documentType);
}
