"use client";

import type { AttachmentViewerResolvedDerivedState } from "@/lib/documents/attachment-viewer-state";
import { AttachmentViewerSection } from "@/components/documents/AttachmentViewerSection";
import { OfficeInlineViewer } from "@/components/office/OfficeInlineViewer";

export type AttachmentViewerContentLabels = {
  panelTitle: string;
  embedTitle: string;
  unavailableInline: string;
  noEmbedInline: string;
  openInOffice?: string;
  loading?: string;
  loadError?: string;
};

export type AttachmentViewerContentProps = {
  resolved: AttachmentViewerResolvedDerivedState;
  labels: AttachmentViewerContentLabels;
};

/**
 * Eingebetteter Viewer: Office-Workspace statt Roh-iframe.
 */
export function AttachmentViewerContent({ resolved, labels }: AttachmentViewerContentProps) {
  return (
    <AttachmentViewerSection title={labels.panelTitle}>
      <div data-testid="attachment-viewer-content">
        {resolved.kind === "unavailable" ? (
          <p className="text-xs text-[var(--status-warn-fg)]">{labels.unavailableInline}</p>
        ) : null}
        {resolved.kind === "actions_only" ? (
          <p className="text-xs text-[var(--shell-text-muted)]">{labels.noEmbedInline}</p>
        ) : null}
        {resolved.kind === "preview_embed" ? (
          <OfficeInlineViewer
            attachmentId={resolved.attachment.id}
            contentUrl={resolved.previewUrl}
            fileName={resolved.attachment.fileName}
            mimeType={resolved.attachment.mimeType}
            openLabel={labels.openInOffice ?? labels.embedTitle}
            loadingLabel={labels.loading ?? labels.embedTitle}
            errorLabel={labels.loadError ?? labels.unavailableInline}
          />
        ) : null}
      </div>
    </AttachmentViewerSection>
  );
}
