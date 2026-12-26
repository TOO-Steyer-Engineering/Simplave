/**
 * Dokumenten-Detail: expliziter Zustand für den Block „Aktuelle Datei“
 * (Regression / Smoke-Hardening; serverseitig aufgebaut, serialisierbar an den Client).
 */

import type { AttachmentViewModel } from "./attachment-types";
import { getAttachmentFileActionsVisibility, type AttachmentFileActionsVisibility } from "./attachment-file-actions";

export type DocumentDetailCurrentFileSectionState =
  | { kind: "absent" }
  | { kind: "unresolved_reference" }
  | { kind: "resolved"; attachment: AttachmentViewModel };

/**
 * Ermittelt den Anzeigezustand aus DB-Referenz und Ergebnis von fetchDocumentAttachments.
 * Es wird nur die aktuelle Datei-ID berücksichtigt (kein zusätzlicher Fetch).
 */
export function buildDocumentDetailCurrentFileSectionState(
  currentFileId: string | null | undefined,
  vms: AttachmentViewModel[]
): DocumentDetailCurrentFileSectionState {
  if (currentFileId == null || String(currentFileId).trim() === "") {
    return { kind: "absent" };
  }
  if (vms.length === 0) {
    return { kind: "unresolved_reference" };
  }
  return { kind: "resolved", attachment: vms[0] };
}

/** Alias über {@link getAttachmentFileActionsVisibility} (AttachmentViewModel). */
export function resolvedCurrentFileActionVisibility(attachment: AttachmentViewModel): AttachmentFileActionsVisibility {
  return getAttachmentFileActionsVisibility({
    downloadUrl: attachment.downloadUrl,
    previewUrl: attachment.previewUrl,
  });
}
