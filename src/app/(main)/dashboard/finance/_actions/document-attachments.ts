"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireFinanceWrite } from "@/lib/permissions/requirePermission";
import type { AttachmentMutationResult, AttachmentDocumentContext } from "@/lib/documents/attachment-action-types";
import {
  executeAttachmentUpload,
  executeAttachmentRemove,
  executeAttachmentReplace,
} from "@/lib/documents/attachment-storage-actions";
import { validateAttachmentCategory, resolveUploadCategory } from "@/lib/documents/attachment-policy";

async function resolveDocumentContext(
  formData: FormData
): Promise<{ ctx: AttachmentDocumentContext; userId: string } | AttachmentMutationResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { success: false, attachmentId: null, error: "access_denied" };

  await requireFinanceWrite(supabase, "/dashboard?error=forbidden");

  const documentType = formData.get("documentType") as string;
  const documentId = formData.get("documentId") as string;
  const documentStatus = formData.get("documentStatus") as string;

  if (!documentType || !documentId || !documentStatus) {
    return { success: false, attachmentId: null, error: "missing_fields" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", user.id)
    .single();

  if (!profile?.tenant_id) {
    return { success: false, attachmentId: null, error: "access_denied" };
  }

  return {
    ctx: {
      documentType,
      documentId,
      documentStatus,
      tenantId: profile.tenant_id,
    },
    userId: user.id,
  };
}

function revalidateDetailPath(documentType: string, documentId: string) {
  const routeMap: Record<string, string> = {
    payment_confirmation: "finance-core-payment-confirmations",
    receipt: "finance-core-receipts",
    expense_receipt: "finance-core-expense-receipts",
    dunning: "finance-core-dunning",
    delivery_note: "finance-core-delivery-notes",
    proforma_invoice: "finance-core-proforma-invoices",
    invoice: "finance-core-invoices",
    offer: "finance-core-offers",
    order: "finance-core-orders",
    credit_note: "finance-core-credit-notes",
    accounts_payable: "finance-core-accounts-payable",
  };
  const segment = routeMap[documentType];
  if (segment) {
    revalidatePath(`/dashboard/finance/${segment}/${documentId}`);
  }
}

export async function uploadDocumentAttachment(
  formData: FormData
): Promise<AttachmentMutationResult> {
  const resolved = await resolveDocumentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  const { ctx, userId } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const file = formData.get("file") as File;
  const label = (formData.get("label") as string) || null;
  const categoryRaw = (formData.get("category") as string) || null;

  if (!file || file.size === 0) {
    return { success: false, attachmentId: null, error: "missing_fields" };
  }

  const catCheck = validateAttachmentCategory(ctx.documentType, categoryRaw);
  if (!catCheck.allowed) return { success: false, attachmentId: null, error: catCheck.reason! };

  const category = resolveUploadCategory(ctx.documentType, categoryRaw);

  const result = await executeAttachmentUpload(
    ctx, file, label, "document_attachment", userId, category
  );

  if (result.success) {
    revalidateDetailPath(ctx.documentType, ctx.documentId);
  }

  return result;
}

export async function removeDocumentAttachment(
  formData: FormData
): Promise<AttachmentMutationResult> {
  const resolved = await resolveDocumentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  const { ctx } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const attachmentId = formData.get("attachmentId") as string;

  if (!attachmentId) {
    return { success: false, attachmentId: null, error: "missing_fields" };
  }

  const result = await executeAttachmentRemove(ctx, attachmentId);

  if (result.success) {
    revalidateDetailPath(ctx.documentType, ctx.documentId);
  }

  return result;
}

export async function replaceDocumentAttachment(
  formData: FormData
): Promise<AttachmentMutationResult> {
  const resolved = await resolveDocumentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  const { ctx, userId } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const existingAttachmentId = formData.get("attachmentId") as string;
  const file = formData.get("file") as File;
  const label = (formData.get("label") as string) || null;

  if (!existingAttachmentId || !file || file.size === 0) {
    return { success: false, attachmentId: null, error: "missing_fields" };
  }

  const result = await executeAttachmentReplace(
    ctx, existingAttachmentId, file, label, userId
  );

  if (result.success) {
    revalidateDetailPath(ctx.documentType, ctx.documentId);
  }

  return result;
}

export async function reorderDocumentAttachments(
  formData: FormData
): Promise<AttachmentMutationResult> {
  const resolved = await resolveDocumentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  // Reorder is server-side prepared but not productively exposed in UI yet.
  // core.files has no sort_order column – would need migration to be fully functional.
  return { success: true, attachmentId: null, error: null };
}
