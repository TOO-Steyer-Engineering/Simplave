/**
 * P42d: Server-side storage mutation helpers for attachments.
 * Handles upload, replace, remove with tenant-safe path construction,
 * consistent DB/storage ordering and domain error mapping.
 */

import { createClient } from "@/lib/database/server";
import type { AttachmentMutationResult, AttachmentDocumentContext, AttachmentPolicyErrorCode } from "./attachment-action-types";
import type { AttachmentSourceKind } from "./attachment-types";
import { evaluateAttachmentActionPolicy } from "./attachment-policy";

const FINANCE_BUCKET = "finance-documents";

function domainError(code: AttachmentPolicyErrorCode): AttachmentMutationResult {
  return { success: false, attachmentId: null, error: code };
}

export function buildAttachmentStorageTarget(
  tenantId: string,
  documentType: string,
  documentId: string,
  fileName: string
): { bucket: string; objectPath: string } {
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const random = Math.random().toString(36).slice(2, 10);
  const unique = `${Date.now()}_${random}_${sanitized}`;
  return {
    bucket: FINANCE_BUCKET,
    objectPath: `${tenantId}/${documentType}/${documentId}/${unique}`,
  };
}

export async function uploadDocumentAttachmentObject(
  bucket: string,
  objectPath: string,
  file: File
): Promise<{ success: boolean; error: AttachmentPolicyErrorCode | null }> {
  try {
    const supabase = await createClient();
    const arrayBuffer = await file.arrayBuffer();
    const { error } = await supabase.storage
      .from(bucket)
      .upload(objectPath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Storage upload error:", error.message);
      return { success: false, error: "storage_failed" };
    }
    return { success: true, error: null };
  } catch {
    return { success: false, error: "storage_failed" };
  }
}

export async function removeDocumentAttachmentObject(
  bucket: string,
  objectPath: string
): Promise<{ success: boolean; error: AttachmentPolicyErrorCode | null }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.storage
      .from(bucket)
      .remove([objectPath]);

    if (error) {
      console.error("Storage remove error:", error.message);
      return { success: false, error: "storage_failed" };
    }
    return { success: true, error: null };
  } catch {
    return { success: false, error: "storage_failed" };
  }
}

export async function persistDocumentAttachmentRow(
  tenantId: string,
  storagePath: string,
  fileName: string,
  mimeType: string,
  sizeBytes: number,
  uploadedBy: string
): Promise<{ id: string | null; error: AttachmentPolicyErrorCode | null }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .schema("core")
      .from("files")
      .insert({
        tenant_id: tenantId,
        storage_path: storagePath,
        file_name: fileName,
        mime_type: mimeType,
        size_bytes: sizeBytes,
        uploaded_by: uploadedBy,
      })
      .select("id")
      .single();

    if (error || !data) {
      console.error("DB insert error:", error?.message);
      return { id: null, error: "storage_failed" };
    }
    return { id: data.id, error: null };
  } catch {
    return { id: null, error: "storage_failed" };
  }
}

export async function deleteDocumentAttachmentRow(
  fileId: string
): Promise<{ success: boolean; error: AttachmentPolicyErrorCode | null }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase
      .schema("core")
      .from("files")
      .delete()
      .eq("id", fileId);

    if (error) {
      console.error("DB delete error:", error.message);
      return { success: false, error: "storage_failed" };
    }
    return { success: true, error: null };
  } catch {
    return { success: false, error: "storage_failed" };
  }
}

export async function executeAttachmentUpload(
  ctx: AttachmentDocumentContext,
  file: File,
  label: string | null,
  sourceKind: AttachmentSourceKind,
  userId: string,
  _category?: string
): Promise<AttachmentMutationResult> {
  const decision = evaluateAttachmentActionPolicy(
    ctx, "upload", file.type, file.size
  );
  if (!decision.allowed) return domainError(decision.reason!);

  const target = buildAttachmentStorageTarget(
    ctx.tenantId, ctx.documentType, ctx.documentId, file.name
  );
  const storagePath = `${target.bucket}/${target.objectPath}`;

  const uploadResult = await uploadDocumentAttachmentObject(
    target.bucket, target.objectPath, file
  );
  if (!uploadResult.success) return domainError(uploadResult.error!);

  const dbResult = await persistDocumentAttachmentRow(
    ctx.tenantId, storagePath, label ?? file.name, file.type, file.size, userId
  );
  if (!dbResult.id) {
    await removeDocumentAttachmentObject(target.bucket, target.objectPath);
    return domainError(dbResult.error!);
  }

  try {
    const { isCaseDocumentType, mirrorAttachmentToCase } = await import(
      "@/lib/files/entity-folders.server"
    );
    if (isCaseDocumentType(ctx.documentType)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      void mirrorAttachmentToCase({
        documentType: ctx.documentType,
        documentId: ctx.documentId,
        fileName: file.name,
        bytes,
        contentType: file.type,
      });
    }
  } catch {
    // Spiegel ist Zusatz -- der ERP-Anhang bleibt.
  }

  return { success: true, attachmentId: dbResult.id, error: null };
}

export async function executeAttachmentRemove(
  ctx: AttachmentDocumentContext,
  attachmentId: string
): Promise<AttachmentMutationResult> {
  const decision = evaluateAttachmentActionPolicy(ctx, "remove");
  if (!decision.allowed) return domainError(decision.reason!);

  const supabase = await createClient();
  const { data: row } = await supabase
    .schema("core")
    .from("files")
    .select("id, storage_path")
    .eq("id", attachmentId)
    .single();

  if (!row) return domainError("attachment_not_found");

  if (row.storage_path) {
    const parts = row.storage_path.startsWith("/")
      ? row.storage_path.slice(1)
      : row.storage_path;
    const slashIdx = parts.indexOf("/");
    if (slashIdx > 0) {
      const bucket = parts.substring(0, slashIdx);
      const objPath = parts.substring(slashIdx + 1);
      await removeDocumentAttachmentObject(bucket, objPath);
    }
  }

  const dbResult = await deleteDocumentAttachmentRow(attachmentId);
  if (!dbResult.success) return domainError(dbResult.error!);

  return { success: true, attachmentId, error: null };
}

export async function executeAttachmentReplace(
  ctx: AttachmentDocumentContext,
  existingAttachmentId: string,
  newFile: File,
  label: string | null,
  userId: string
): Promise<AttachmentMutationResult> {
  const decision = evaluateAttachmentActionPolicy(
    ctx, "replace", newFile.type, newFile.size
  );
  if (!decision.allowed) return domainError(decision.reason!);

  const removeResult = await executeAttachmentRemove(ctx, existingAttachmentId);
  if (!removeResult.success) return removeResult;

  return executeAttachmentUpload(ctx, newFile, label, "document_attachment", userId);
}
