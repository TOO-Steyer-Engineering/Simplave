"use client";

import {
  attachmentSameOriginFileHref,
  getAttachmentFileActionsVisibility,
} from "@/lib/documents/attachment-file-actions";
import { shouldOpenFilePreview } from "@/lib/files/preview-kind";

export type AttachmentFileActionsLinksProps = {
  downloadUrl: string | null | undefined;
  previewUrl: string | null | undefined;
  /** core.files-ID — Download über die Same-Origin-API statt Signed URL. */
  attachmentId?: string | null;
  downloadLabel: string;
  previewLabel: string;
  fileName?: string | null;
  mimeType?: string | null;
  onPreview?: () => void;
  /** Container um die Links; bei fehlenden URLs wird nichts gerendert. */
  className?: string;
  linkClassName?: string;
};

/**
 * Download bleibt nativ; Vorschau öffnet den Datei-Dialog wenn `onPreview` gesetzt ist.
 */
export function AttachmentFileActionsLinks({
  downloadUrl,
  previewUrl,
  attachmentId,
  downloadLabel,
  previewLabel,
  fileName,
  onPreview,
  className = "flex flex-wrap gap-4",
  linkClassName = "text-sm ui-link",
}: AttachmentFileActionsLinksProps) {
  const fileHref = downloadUrl || (attachmentId ? attachmentSameOriginFileHref(attachmentId) : null);
  const v = getAttachmentFileActionsVisibility({ downloadUrl, previewUrl, attachmentId });
  if (!v.showAnyAction) return null;

  const showPreviewButton =
    v.showPreviewAction && onPreview && shouldOpenFilePreview(fileName ?? "");

  return (
    <div className={className}>
      {v.showDownloadAction && fileHref ? (
        <a href={fileHref} className={linkClassName} download>
          {downloadLabel}
        </a>
      ) : null}
      {showPreviewButton ? (
        <button type="button" className={linkClassName} onClick={onPreview}>
          {previewLabel}
        </button>
      ) : null}
    </div>
  );
}
