/**
 * Documents Attachment Viewer Foundation — abgeleiteter Zustand aus dem kanonischen AttachmentViewModel.
 * Keine zweite Datenquelle; keine Storage-Felder.
 */

import type { AttachmentViewModel } from "./attachment-types";
import type { DocumentDetailCurrentFileSectionState } from "./document-detail-current-file";

/** Abgeleiteter Viewer-Zustand für eine aufgelöste aktuelle Datei (nach Metadaten-Block). */
export type AttachmentViewerResolvedDerivedState =
  | { kind: "unavailable"; attachment: AttachmentViewModel }
  | { kind: "preview_embed"; attachment: AttachmentViewModel; previewUrl: string }
  | { kind: "actions_only"; attachment: AttachmentViewModel };

/**
 * Aus AttachmentViewModel: Verfügbarkeit zuerst, dann eingebettete Vorschau nur bei vorhandener previewUrl.
 */
export function deriveAttachmentViewerFromResolvedAttachment(
  attachment: AttachmentViewModel
): AttachmentViewerResolvedDerivedState {
  if (attachment.availabilityStatus !== "available") {
    return { kind: "unavailable", attachment };
  }
  if (attachment.previewUrl) {
    return { kind: "preview_embed", attachment, previewUrl: attachment.previewUrl };
  }
  return { kind: "actions_only", attachment };
}

/**
 * Für Tests und konsistente Einordnung: gleiche Ableitung aus dem Current-File-Section-State.
 * Liefert `null`, wenn kein Viewer-Teil für einen resolved-Zweig sinnvoll getrennt werden muss (absent/unresolved).
 */
export function deriveAttachmentViewerFromCurrentFileSection(
  state: DocumentDetailCurrentFileSectionState
): AttachmentViewerResolvedDerivedState | null {
  if (state.kind !== "resolved") return null;
  return deriveAttachmentViewerFromResolvedAttachment(state.attachment);
}
