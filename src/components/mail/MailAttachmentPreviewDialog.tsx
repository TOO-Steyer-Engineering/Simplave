"use client";

import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import type { MailAttachment } from "@/lib/mail/types";

export function MailAttachmentPreviewDialog({
  attachment,
  onClose,
}: {
  attachment: MailAttachment | null;
  returnTo?: string;
  onClose: () => void;
}) {
  const id = attachment?.id;
  const href = id ? `/api/mail/attachments/${id}` : "";
  const previewHref = id ? `/api/mail/attachments/${id}?inline=1` : "";
  return (
    <FilesPreviewDialog
      fileName={attachment?.filename ?? null}
      sizeBytes={attachment?.size_bytes}
      previewHref={previewHref}
      downloadHref={href}
      onClose={onClose}
    />
  );
}
