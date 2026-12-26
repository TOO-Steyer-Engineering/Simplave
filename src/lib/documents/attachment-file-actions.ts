/**
 * Gemeinsame Sichtbarkeit für Datei-Aktionen Download / Vorschau (keine Backend-Logik).
 * Reihenfolge in der UI: immer Download vor Vorschau.
 */

export type AttachmentFileActionsVisibility = {
  showDownloadAction: boolean;
  showPreviewAction: boolean;
  showAnyAction: boolean;
};

export function attachmentSameOriginFileHref(attachmentId: string): string {
  return `/api/documents/attachments/${encodeURIComponent(attachmentId)}/file`;
}

export function getAttachmentFileActionsVisibility(input: {
  downloadUrl: string | null | undefined;
  previewUrl: string | null | undefined;
  attachmentId?: string | null;
}): AttachmentFileActionsVisibility {
  const hasSameOriginFile = Boolean(input.attachmentId);
  const showDownloadAction = Boolean(input.downloadUrl) || hasSameOriginFile;
  const contentUrl = input.previewUrl || input.downloadUrl;
  const showPreviewAction = Boolean(contentUrl) || hasSameOriginFile;
  return {
    showDownloadAction,
    showPreviewAction,
    showAnyAction: showDownloadAction || showPreviewAction,
  };
}
