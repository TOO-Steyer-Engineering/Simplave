/**
 * P42d: Attachment action types – shared contract for Policy, Server Actions and UI.
 * References read-types from attachment-types.ts without duplication.
 */

import type { AttachmentAvailabilityStatus, AttachmentSourceKind } from "./attachment-types";

export type AttachmentActionKind = "upload" | "replace" | "remove" | "reorder";

export type AttachmentPolicyErrorCode =
  | "invalid_type"
  | "file_too_large"
  | "action_locked"
  | "access_denied"
  | "storage_failed"
  | "attachment_not_found"
  | "invalid_reference"
  | "unresolved"
  | "max_count_reached"
  | "document_not_found"
  | "missing_fields"
  | "invalid_category"
  | "missing_required_category"
  | "requirement_locked";

export type AttachmentPolicyDecision = {
  allowed: boolean;
  reason: AttachmentPolicyErrorCode | null;
};

export type AttachmentMutationResult = {
  success: boolean;
  attachmentId: string | null;
  error: AttachmentPolicyErrorCode | null;
};

export type AttachmentUploadInput = {
  documentType: string;
  documentId: string;
  file: File;
  label: string | null;
  sourceKind: AttachmentSourceKind;
  category: string | null;
};

export type AttachmentReplaceInput = {
  documentType: string;
  documentId: string;
  existingAttachmentId: string;
  file: File;
  label: string | null;
  category: string | null;
};

export type AttachmentRemoveInput = {
  documentType: string;
  documentId: string;
  attachmentId: string;
};

export type AttachmentReorderInput = {
  documentType: string;
  documentId: string;
  orderedIds: string[];
};

export type AttachmentLifecycleLock = {
  status: string;
  allowedActions: AttachmentActionKind[];
};

export type AttachmentValidationIssue = {
  field: string;
  code: AttachmentPolicyErrorCode;
};

export type AttachmentDocumentContext = {
  documentType: string;
  documentId: string;
  documentStatus: string;
  tenantId: string;
};

export { AttachmentAvailabilityStatus, AttachmentSourceKind };
