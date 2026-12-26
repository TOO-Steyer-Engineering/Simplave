/**
 * P42c/P42e: Canonical Attachment types for the document platform.
 * All UI components consume AttachmentViewModel exclusively.
 */

import type { AttachmentCategoryCode, AttachmentRequirementStatus } from "./attachment-category-types";

export type AttachmentAvailabilityStatus =
  | "available"
  | "missing_object"
  | "invalid_reference"
  | "access_denied"
  | "unresolved";

export type AttachmentSourceKind =
  | "document_attachment"
  | "generated_output"
  | "supporting_evidence"
  | "legacy";

export type AttachmentViewModel = {
  id: string;
  documentType: string;
  documentId: string;
  label: string | null;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number | null;
  bucketName: string | null;
  objectPath: string | null;
  storageProvider: "supabase-storage" | "unknown";
  availabilityStatus: AttachmentAvailabilityStatus;
  previewUrl: string | null;
  downloadUrl: string | null;
  uploadedAt: string | null;
  uploadedBy: string | null;
  sourceKind: AttachmentSourceKind;
  category: AttachmentCategoryCode | null;
  categoryLabelKey: string | null;
  requirementCodes: string[];
  isRequiredCandidate: boolean;
  requirementStatusSummary: AttachmentRequirementStatus | null;
};

export type RawAttachmentRow = {
  id: string;
  storage_path: string | null;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  uploaded_at: string | null;
};

export type StorageRef = {
  bucketName: string;
  objectPath: string;
};
