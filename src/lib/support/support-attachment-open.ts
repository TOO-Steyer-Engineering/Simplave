import { shouldOpenFilePreview } from "@/lib/files/preview-kind";
import { resolveOfficeKind } from "@/lib/office/formats";

export type SupportAttachmentOpenMode = "preview" | "download";

export function supportAttachmentDownloadHref(attachmentId: string): string {
  return `/api/support/tickets/attachments/${encodeURIComponent(attachmentId)}/download`;
}

export function supportAttachmentOpenMode(input: {
  mimeType?: string | null;
  fileName?: string | null;
}): SupportAttachmentOpenMode {
  return shouldOpenFilePreview(input.fileName ?? "") ? "preview" : "download";
}

export function supportAttachmentIsImage(input: {
  mimeType?: string | null;
  fileName?: string | null;
}): boolean {
  return resolveOfficeKind(input) === "image";
}
