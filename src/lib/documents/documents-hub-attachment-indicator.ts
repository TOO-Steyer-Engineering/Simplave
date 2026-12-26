/**
 * Semantischer Vertrag für künftige Hub-Attachment-Indikatoren / Batch-Vorbereitung.
 * Ableitung ausschließlich aus current_file_id (keine zweite Wahrheit, keine Backend-Calls).
 *
 * Wichtig: `current_file_reference_present` bedeutet nur „nicht-leere FK-Referenz auf core.files“ —
 * keine Aussage über Storage-Verfügbarkeit, Lesbarkeit, Preview oder Download.
 */

import type { DocumentsHubAttachmentReadiness } from "./documents-hub-attachment-read-model";

export type HubAttachmentIndicatorReadiness =
  | { kind: "no_current_file_reference" }
  | {
      kind: "current_file_reference_present";
      /** Gleiche UUID wie DocumentsHubRow.current_file_id; für spätere Batch-Auflösung, nicht für UI-Claims. */
      fileId: string;
    };

export function deriveHubAttachmentIndicatorReadiness(
  input: Pick<DocumentsHubAttachmentReadiness, "current_file_id">
): HubAttachmentIndicatorReadiness {
  const id = input.current_file_id?.trim() ?? "";
  if (!id) {
    return { kind: "no_current_file_reference" };
  }
  return { kind: "current_file_reference_present", fileId: id };
}

/** Für spätere Batch-Pfade: stabile, deduplizierte Liste kanonischer Datei-IDs (ohne Fetch). */
export function collectCurrentFileIdsForBatchPrep(rows: Pick<DocumentsHubAttachmentReadiness, "current_file_id">[]): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    const readiness = deriveHubAttachmentIndicatorReadiness(r);
    if (readiness.kind === "current_file_reference_present") {
      set.add(readiness.fileId);
    }
  }
  return [...set].sort();
}
