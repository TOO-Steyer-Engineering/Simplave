/**
 * P19: Document Attachment Strategy
 * Unified model for linking files (core.files) to document contexts.
 * Distinguishes system-generated documents from uploaded/external documents.
 */

export type AttachmentSource = "system_generated" | "user_upload" | "external_reference";

export type AttachmentContext =
  | { module: "finance"; entityType: string; entityId: string }
  | { module: "projects"; entityType: "project_document"; entityId: string }
  | { module: "hr"; entityType: "employee_document" | "qualification"; entityId: string };

export type DocumentAttachment = {
  id: string;
  fileId: string | null;
  source: AttachmentSource;
  context: AttachmentContext;
  title: string;
  mimeType: string | null;
  sizeBytes: number | null;
  externalUrl: string | null;
  createdAt: string;
};

export function isSystemGenerated(attachment: DocumentAttachment): boolean {
  return attachment.source === "system_generated";
}

export function isUserUpload(attachment: DocumentAttachment): boolean {
  return attachment.source === "user_upload";
}

export function isExternalReference(attachment: DocumentAttachment): boolean {
  return attachment.source === "external_reference";
}

export function getAttachmentStorageBucket(context: AttachmentContext): string {
  switch (context.module) {
    case "hr":
      return context.entityType === "qualification" ? "qualification-documents" : "employee-documents";
    case "projects":
      return "project-documents";
    case "finance":
      return "finance-documents";
  }
}

export function validateAttachmentContext(context: AttachmentContext): { valid: boolean; reason: string | null } {
  if (!context.entityId) {
    return { valid: false, reason: "missing_entity_id" };
  }
  if (!context.module) {
    return { valid: false, reason: "missing_module" };
  }
  return { valid: true, reason: null };
}

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export function validateUploadFile(
  mimeType: string,
  sizeBytes: number
): { valid: boolean; reason: string | null } {
  if (!ALLOWED_MIME_TYPES.has(mimeType)) {
    return { valid: false, reason: "unsupported_mime_type" };
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return { valid: false, reason: "file_too_large" };
  }
  return { valid: true, reason: null };
}
