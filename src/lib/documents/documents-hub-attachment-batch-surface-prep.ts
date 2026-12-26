/**
 * Batch-/Surface-Prep für den Documents-Hub: rein aus Hub-Zeilen mit current_file_id,
 * ohne Backend-Calls, ohne Viewer/Preview, ohne zweite Datenwahrheit.
 *
 * Nutzt die bestehende Indicator-Schicht für Deduping (keine Duplikat-Mapper).
 */

import type { DocumentsHubAttachmentReadiness } from "./documents-hub-attachment-read-model";
import {
  collectCurrentFileIdsForBatchPrep,
  deriveHubAttachmentIndicatorReadiness,
} from "./documents-hub-attachment-indicator";

export type HubBatchSurfacePrepStage =
  | "none"
  | "reference_only"
  | "batch_metadata_candidate"
  | "full_vm_candidate";

/**
 * Aus current_file_id allein ist faktisch nur "none" vs. "reference_only" ableitbar
 * (FK auf core.files). Keine Behauptung zu Storage, Metadaten oder VM.
 */
export function deriveHubBatchSurfacePrepDerivedStage(
  input: Pick<DocumentsHubAttachmentReadiness, "current_file_id">
): "none" | "reference_only" {
  const r = deriveHubAttachmentIndicatorReadiness(input);
  if (r.kind === "no_current_file_reference") return "none";
  return "reference_only";
}

/**
 * Konzeptionelle Folgestufen für spätere Folgeblöcke — keine Aussage, dass diese
 * Stufen im aktuellen Hub-Read-Model bereits „erreicht“ sind.
 */
export function hubBatchSurfacePrepConceptualNextStagesAfterDerived(
  derived: "none" | "reference_only"
): readonly HubBatchSurfacePrepStage[] {
  if (derived === "none") return ["reference_only"];
  return ["batch_metadata_candidate", "full_vm_candidate"];
}

export type HubBatchSurfacePrepSummary = {
  /** Deduplizierte IDs für einen späteren Batch-Request (gleiche Semantik wie collectCurrentFileIdsForBatchPrep). */
  dedupedFileIds: string[];
  rowCount: number;
  derivedNoneCount: number;
  derivedReferenceOnlyCount: number;
};

/** Aggregiertes Prep-Summary aus Hub-Zeilen — ohne Fetch, nur Projektion. */
export function buildHubBatchSurfacePrepSummary(
  rows: Pick<DocumentsHubAttachmentReadiness, "current_file_id">[]
): HubBatchSurfacePrepSummary {
  const dedupedFileIds = collectCurrentFileIdsForBatchPrep(rows);
  let derivedNoneCount = 0;
  let derivedReferenceOnlyCount = 0;
  for (const r of rows) {
    const d = deriveHubBatchSurfacePrepDerivedStage(r);
    if (d === "none") derivedNoneCount++;
    else derivedReferenceOnlyCount++;
  }
  return {
    dedupedFileIds,
    rowCount: rows.length,
    derivedNoneCount,
    derivedReferenceOnlyCount,
  };
}

export { collectCurrentFileIdsForBatchPrep };
