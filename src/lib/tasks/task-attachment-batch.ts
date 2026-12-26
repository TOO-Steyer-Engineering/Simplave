import { appToast } from "@/lib/ui/app-toast";

export type TaskAttachmentsBatchResult = {
  success: boolean;
  uploaded: number;
  failed: { name: string; error: string }[];
};

export function taskAttachmentsFormData(
  documentId: string,
  documentStatus: string,
  files: File[],
  category?: string,
): FormData {
  const fd = new FormData();
  fd.set("documentType", "tenant_task");
  fd.set("documentId", documentId);
  fd.set("documentStatus", documentStatus);
  if (category) fd.set("category", category);
  for (const file of files) fd.append("file", file);
  return fd;
}

export function reportTaskAttachmentBatch(
  result: TaskAttachmentsBatchResult,
  t: (key: string, vars?: Record<string, string | number>) => string,
) {
  if (result.failed.length === 0) return;
  if (result.uploaded > 0) {
    appToast.warning(
      t("dashboard.tasks.attachmentsPartialFail", {
        ok: result.uploaded,
        fail: result.failed.length,
      }),
    );
    return;
  }
  appToast.error(t("dashboard.tasks.errors.generic"));
}
