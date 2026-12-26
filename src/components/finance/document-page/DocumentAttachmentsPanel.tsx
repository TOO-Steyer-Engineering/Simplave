"use client";

import { useRouter } from "next/navigation";

import {
  removeDocumentAttachment,
  replaceDocumentAttachment,
  uploadDocumentAttachment,
} from "@/app/(main)/dashboard/finance/_actions/document-attachments";
import { DocumentAttachmentList } from "@/components/company/DocumentAttachmentList";
import { useT } from "@/i18n/useT";
import type { AttachmentActionKind } from "@/lib/documents/attachment-action-types";
import type { AttachmentCategoryCode } from "@/lib/documents/attachment-category-types";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";

/** Anhänge eines Belegs in der Seitenspalte (z. B. die Bestellung des Kunden an der AB). */
export function DocumentAttachmentsPanel({
  items,
  documentType,
  documentId,
  status,
  canWrite,
  allowedActions,
  allowedCategories,
}: {
  items: AttachmentViewModel[];
  documentType: string;
  documentId: string;
  status: string;
  canWrite: boolean;
  allowedActions: AttachmentActionKind[];
  allowedCategories: AttachmentCategoryCode[];
}) {
  const t = useT();
  const router = useRouter();
  const after = <T,>(result: T & { success?: boolean }) => {
    if (result.success) router.refresh();
    return result;
  };
  return (
    <DocumentAttachmentList
      items={items}
      emptyLabel={t("common.noAttachments")}
      allowedCategories={allowedCategories}
      actions={
        canWrite
          ? {
              documentType,
              documentId,
              documentStatus: status,
              allowedActions,
              onUpload: async (formData) => after(await uploadDocumentAttachment(formData)),
              onRemove: async (formData) => after(await removeDocumentAttachment(formData)),
              onReplace: async (formData) => after(await replaceDocumentAttachment(formData)),
            }
          : undefined
      }
    />
  );
}
