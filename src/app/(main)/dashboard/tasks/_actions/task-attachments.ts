"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { Routes } from "@/lib/routes";
import type { AttachmentMutationResult, AttachmentDocumentContext } from "@/lib/documents/attachment-action-types";
import {
  executeAttachmentUpload,
  executeAttachmentRemove,
  executeAttachmentReplace,
} from "@/lib/documents/attachment-storage-actions";
import { validateAttachmentCategory, resolveUploadCategory } from "@/lib/documents/attachment-policy";
import { getAllowedActionsForStatus } from "@/lib/documents/attachment-policy";
import { getAttachmentRuleSet } from "@/lib/documents/attachment-category-rules";
import { fetchDocumentAttachments } from "@/lib/documents/attachment-storage";
import { getTenantTaskById } from "@/lib/tasks/tenant-tasks-service";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import type { AttachmentCategoryCode } from "@/lib/documents/attachment-category-types";
import { uploadFilesSequentially } from "@/lib/documents/upload-files-sequentially";
import type { TaskAttachmentsBatchResult } from "@/lib/tasks/task-attachment-batch";

const TASK_ATTACHMENT_TYPE = "tenant_task";

async function resolveTaskAttachmentContext(
  formData: FormData,
): Promise<{ ctx: AttachmentDocumentContext; userId: string } | AttachmentMutationResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, attachmentId: null, error: "access_denied" };

  const documentId = formData.get("documentId") as string;
  const documentStatus = formData.get("documentStatus") as string;
  if (!documentId || !documentStatus) {
    return { success: false, attachmentId: null, error: "missing_fields" };
  }

  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { success: false, attachmentId: null, error: "access_denied" };

  const task = await getTenantTaskById(supabase, tenantId, documentId);
  if (!task) return { success: false, attachmentId: null, error: "access_denied" };

  return {
    ctx: {
      documentType: TASK_ATTACHMENT_TYPE,
      documentId,
      documentStatus,
      tenantId,
    },
    userId: user.id,
  };
}

function revalidateTaskPaths() {
  revalidatePath(Routes.tasks.root);
  revalidatePath(Routes.dashboard);
}

export async function uploadTaskAttachment(formData: FormData): Promise<AttachmentMutationResult> {
  const resolved = await resolveTaskAttachmentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  const { ctx, userId } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const file = formData.get("file") as File;
  const label = (formData.get("label") as string) || null;
  const categoryRaw = (formData.get("category") as string) || null;
  const categoryDecision = validateAttachmentCategory(ctx.documentType, categoryRaw);
  if (!categoryDecision.allowed) {
    return { success: false, attachmentId: null, error: categoryDecision.reason! };
  }
  const category = resolveUploadCategory(ctx.documentType, categoryRaw);

  const result = await executeAttachmentUpload(ctx, file, label, "document_attachment", userId, category);
  if (result.success) revalidateTaskPaths();
  return result;
}

export async function uploadTaskAttachments(formData: FormData): Promise<TaskAttachmentsBatchResult> {
  const files = formData.getAll("file").filter((entry): entry is File => entry instanceof File);
  const failAll = (error: string): TaskAttachmentsBatchResult => ({
    success: false,
    uploaded: 0,
    failed: files.map((file) => ({ name: file.name, error })),
  });

  const resolved = await resolveTaskAttachmentContext(formData);
  if ("error" in resolved && resolved.error) return failAll(resolved.error);

  const { ctx, userId } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const categoryRaw = (formData.get("category") as string) || null;
  const categoryDecision = validateAttachmentCategory(ctx.documentType, categoryRaw);
  if (!categoryDecision.allowed) return failAll(categoryDecision.reason ?? "invalid_category");
  const category = resolveUploadCategory(ctx.documentType, categoryRaw);

  const result = await uploadFilesSequentially(files, async (file) => {
    const upload = await executeAttachmentUpload(
      ctx,
      file,
      file.name,
      "document_attachment",
      userId,
      category,
    );
    return { success: upload.success, error: upload.error };
  });
  if (result.uploaded > 0) revalidateTaskPaths();
  return result;
}

export async function removeTaskAttachment(formData: FormData): Promise<AttachmentMutationResult> {
  const resolved = await resolveTaskAttachmentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  const { ctx } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const attachmentId = formData.get("attachmentId") as string;
  if (!attachmentId) return { success: false, attachmentId: null, error: "missing_fields" };

  const result = await executeAttachmentRemove(ctx, attachmentId);
  if (result.success) revalidateTaskPaths();
  return result;
}

export async function replaceTaskAttachment(formData: FormData): Promise<AttachmentMutationResult> {
  const resolved = await resolveTaskAttachmentContext(formData);
  if ("error" in resolved && resolved.error) return resolved as AttachmentMutationResult;

  const { ctx, userId } = resolved as { ctx: AttachmentDocumentContext; userId: string };
  const attachmentId = formData.get("attachmentId") as string;
  const file = formData.get("file") as File;
  if (!attachmentId || !file) return { success: false, attachmentId: null, error: "missing_fields" };

  const result = await executeAttachmentReplace(ctx, attachmentId, file, null, userId);
  if (result.success) revalidateTaskPaths();
  return result;
}

export type TaskViewPayload = {
  taskId: string;
  status: string;
  attachments: AttachmentViewModel[];
  allowedAttachmentActions: ReturnType<typeof getAllowedActionsForStatus>;
  allowedCategories: AttachmentCategoryCode[];
};

export async function loadTaskViewPayload(taskId: string): Promise<
  { ok: true; data: TaskViewPayload } | { ok: false; error: string }
> {
  const supabase = await createClient();
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "no_tenant" };

  const task = await getTenantTaskById(supabase, tenantId, taskId);
  if (!task) return { ok: false, error: "not_found" };

  const attachments = await fetchDocumentAttachments(
    TASK_ATTACHMENT_TYPE,
    taskId,
    [],
    tenantId,
  );
  const ruleSet = getAttachmentRuleSet(TASK_ATTACHMENT_TYPE);

  return {
    ok: true,
    data: {
      taskId: task.id,
      status: task.status,
      attachments,
      allowedAttachmentActions: getAllowedActionsForStatus(TASK_ATTACHMENT_TYPE, task.status),
      allowedCategories: ruleSet.allowedCategories,
    },
  };
}
