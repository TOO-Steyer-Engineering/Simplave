/**
 * Batch-Metadaten-Foundation für den Documents-Hub: Zieltypisierung und heute ableitbare
 * Zustände — ohne Backend-Calls, ohne Viewer/Preview, ohne zweite Datenwahrheit.
 *
 * Baut auf Read-Model / Indicator auf; ergänzt ein explizites Zielbild für spätere Batch-Responses.
 */

import type { DocumentsHubAttachmentReadiness } from "./documents-hub-attachment-read-model";
import { deriveHubAttachmentIndicatorReadiness } from "./documents-hub-attachment-indicator";
import type { AttachmentAvailabilityStatus } from "./attachment-types";

/** Aus Hub-Zeilen ohne Batch-Endpunkt faktisch ableitbar (nur current_file_id). */
export type HubBatchMetadataTodayDerived =
  | { kind: "none" }
  | { kind: "reference_only"; fileId: string };

export function deriveHubBatchMetadataTodayDerived(
  row: Pick<DocumentsHubAttachmentReadiness, "current_file_id">
): HubBatchMetadataTodayDerived {
  const r = deriveHubAttachmentIndicatorReadiness(row);
  if (r.kind === "no_current_file_reference") return { kind: "none" };
  return { kind: "reference_only", fileId: r.fileId };
}

/**
 * Minimale Metadaten-Slice, die ein späterer Batch-Endpunkt theoretisch liefern könnte,
 * ohne AttachmentViewModel zu ersetzen und ohne Preview-/Download-Semantik.
 *
 * — `displayName` / `mimeType` / `sizeBytes`: reine Anzeige-/Listeninformation, keine Behauptung
 *   von Nutzbarkeit, Vorschau oder Download.
 * — `availabilityStatus`: optional; eine Anzeige im Hub daraus wäre eine separate Governance-Entscheidung.
 */
export type HubBatchMetadataFutureSlice = {
  fileId: string;
  displayName?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  availabilityStatus?: AttachmentAvailabilityStatus;
};

/**
 * Kanonische AttachmentViewModel-Felder, die für einen Hub-Listen-Batch aus Sicht
 * „Datei-Nutzbarkeit“ typischerweise problematisch wären, solange keine zweite Surface
 * freigegeben ist — Zielbild-Dokumentation, kein Runtime-Enforcement.
 */
export const HUB_BATCH_METADATA_VIEW_MODEL_KEYS_EXCLUDED_FROM_HUB_LIST_BATCH_SLICE = [
  "previewUrl",
  "downloadUrl",
  "documentType",
  "documentId",
  "label",
  "bucketName",
  "objectPath",
  "storageProvider",
  "sourceKind",
  "category",
  "categoryLabelKey",
  "requirementCodes",
  "isRequiredCandidate",
  "requirementStatusSummary",
  "uploadedAt",
  "uploadedBy",
] as const satisfies readonly (keyof import("./attachment-types").AttachmentViewModel)[];

/** Indexiert Batch-Slices nach fileId (letzte gewinnt bei Duplikaten). */
export function indexHubBatchMetadataFutureSlicesByFileId(
  slices: readonly HubBatchMetadataFutureSlice[]
): ReadonlyMap<string, HubBatchMetadataFutureSlice> {
  const m = new Map<string, HubBatchMetadataFutureSlice>();
  for (const s of slices) {
    m.set(s.fileId, s);
  }
  return m;
}

/**
 * Rein typische Projektion: heute-Zustand + optionaler Batch-Slice (wenn später geliefert).
 * Kein Fetch; dient als Zielbild für zusammengeführte Hub-Zeilen nach Batch.
 */
export type HubBatchMetadataMergedProjection =
  | { kind: "none" }
  | {
      kind: "reference_only";
      fileId: string;
      batchSlice: HubBatchMetadataFutureSlice | null;
    };

export function projectHubBatchMetadataMerged(
  row: Pick<DocumentsHubAttachmentReadiness, "current_file_id">,
  batchByFileId: ReadonlyMap<string, HubBatchMetadataFutureSlice> | null
): HubBatchMetadataMergedProjection {
  const today = deriveHubBatchMetadataTodayDerived(row);
  if (today.kind === "none") return { kind: "none" };
  const slice = batchByFileId?.get(today.fileId) ?? null;
  return { kind: "reference_only", fileId: today.fileId, batchSlice: slice };
}
