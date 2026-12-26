"use client";

import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import type { SupportAttachmentRow } from "@/lib/support/support-ticket-types";

export function SupportAttachmentPreviewDialog({
  attachment,
  onClose,
}: {
  attachment: SupportAttachmentRow | null;
  returnTo?: string;
  onClose: () => void;
}) {
  const downloadHref = attachment
    ? `/api/support/tickets/attachments/${attachment.id}/download`
    : "";
  const previewHref = downloadHref ? `${downloadHref}?inline=1` : "";
  return (
    <FilesPreviewDialog
      fileName={attachment?.filename ?? null}
      sizeBytes={attachment?.size_bytes}
      previewHref={previewHref}
      downloadHref={downloadHref}
      onClose={onClose}
    />
  );
}
