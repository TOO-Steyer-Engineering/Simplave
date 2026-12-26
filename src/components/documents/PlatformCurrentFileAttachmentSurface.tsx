"use client";

import { AttachmentFileActionsLinks } from "@/components/documents/AttachmentFileActionsLinks";
import { AttachmentFileMetadataBlock } from "@/components/documents/AttachmentFileMetadataBlock";
import { AttachmentSurfaceSection } from "@/components/documents/AttachmentSurfaceSection";
import { AttachmentViewerContent, type AttachmentViewerContentLabels } from "@/components/documents/AttachmentViewerContent";
import { FilesPreviewDialog } from "@/components/files/FilesPreviewDialog";
import type { DocumentDetailCurrentFileSectionState } from "@/lib/documents/document-detail-current-file";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";
import { attachmentSameOriginFileHref } from "@/lib/documents/attachment-file-actions";
import { deriveAttachmentViewerFromResolvedAttachment } from "@/lib/documents/attachment-viewer-state";
import { useFilePreview } from "@/hooks/use-file-preview";

export type PlatformCurrentFileAttachmentSurfaceProps = {
  state: DocumentDetailCurrentFileSectionState;
  sectionTitle: string;
  unresolvedLabel: string;
  downloadLabel: string;
  previewLabel: string;
  translateAvailability: (status: AttachmentViewModel["availabilityStatus"]) => string;
  viewerLabels: AttachmentViewerContentLabels;
};

/**
 * Current-File-Block der Plattform-Dokumenten-Detailseite: Panel + Metadaten + Aktionen.
 */
export function PlatformCurrentFileAttachmentSurface({
  state,
  sectionTitle,
  unresolvedLabel,
  downloadLabel,
  previewLabel,
  translateAvailability,
  viewerLabels,
}: PlatformCurrentFileAttachmentSurfaceProps) {
  const { target, openFile, close } = useFilePreview();

  if (state.kind === "absent") return null;

  function openCurrentFile() {
    if (state.kind !== "resolved") return;
    const attachment = state.attachment;
    const previewHref = attachmentSameOriginFileHref(attachment.id);
    const downloadHref =
      attachment.downloadUrl || attachmentSameOriginFileHref(attachment.id);
    openFile({
      fileName: attachment.fileName,
      sizeBytes: attachment.sizeBytes ?? undefined,
      previewHref,
      downloadHref,
    });
  }

  return (
    <AttachmentSurfaceSection title={sectionTitle}>
      {state.kind === "unresolved_reference" ? (
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{unresolvedLabel}</p>
      ) : (
        <>
          <AttachmentFileMetadataBlock
            fileName={state.attachment.fileName}
            availabilityLabel={translateAvailability(state.attachment.availabilityStatus)}
          />
          <AttachmentViewerContent
            resolved={deriveAttachmentViewerFromResolvedAttachment(state.attachment)}
            labels={viewerLabels}
          />
          <AttachmentFileActionsLinks
            attachmentId={state.attachment.id}
            downloadUrl={state.attachment.downloadUrl}
            previewUrl={state.attachment.previewUrl}
            fileName={state.attachment.fileName}
            mimeType={state.attachment.mimeType}
            downloadLabel={downloadLabel}
            previewLabel={previewLabel}
            onPreview={openCurrentFile}
            className="mt-3 flex flex-wrap gap-4"
            linkClassName="text-sm ui-link"
          />
          <FilesPreviewDialog
            fileName={target?.fileName ?? null}
            sizeBytes={target?.sizeBytes}
            previewHref={target?.previewHref ?? ""}
            downloadHref={target?.downloadHref ?? ""}
            onClose={close}
          />
        </>
      )}
    </AttachmentSurfaceSection>
  );
}
