/**
 * Transportagnostischer Vertrag für einen späteren Hub-Batch-Metadatenpfad (Server Action,
 * HTTP-Route, RPC o. ä.). Keine Backend-Calls, keine Viewer-/Preview-Logik.
 *
 * Grenze zum Runtime-Block: Request/Response-Typen und reine Normalisierungs-/Merge-Helfer —
 * kein fetch(), kein Supabase-Client.
 */

import type { DocumentsHubAttachmentReadiness } from "./documents-hub-attachment-read-model";
import {
  indexHubBatchMetadataFutureSlicesByFileId,
  projectHubBatchMetadataMerged,
  type HubBatchMetadataFutureSlice,
  type HubBatchMetadataMergedProjection,
} from "./documents-hub-attachment-batch-metadata-foundation";

/** Versionslabel für Audit/Weiterentwicklung des JSON-/Contract-Shape (nicht Produktversion). */
export const HUB_BATCH_METADATA_BATCH_CONTRACT_LABEL = "documents-hub-batch-metadata.v1" as const;

/**
 * Minimale Request-Form: deduplizierte `core.files`-IDs (typischerweise aus
 * `collectCurrentFileIdsForBatchPrep`). Tenant-/Auth-Kontext ist serverseitig zu erzwingen —
 * nicht Teil dieses Payload-Vertrags (vermeidet doppelte Wahrheit im Client).
 */
export type HubBatchMetadataBatchRequestContract = {
  readonly fileIds: readonly string[];
};

/**
 * Minimale Response-Form: nur `HubBatchMetadataFutureSlice`-Einträge — keine Preview-/Download-URLs,
 * kein `AttachmentViewModel` (siehe Batch-Metadata-Foundation).
 */
export type HubBatchMetadataBatchResponseContract = {
  readonly slices: readonly HubBatchMetadataFutureSlice[];
};

/** Normalisiert Request-IDs: trim, dedupe, lexikographische Sortierung — stabil für Caching/Vergleiche. */
export function normalizeHubBatchMetadataRequestFileIds(fileIds: readonly string[]): readonly string[] {
  const set = new Set<string>();
  for (const id of fileIds) {
    const t = id.trim();
    if (t) set.add(t);
  }
  return [...set].sort();
}

/** Baut aus einem Response-Vertrag die Map für `projectHubBatchMetadataMerged`. */
export function hubBatchMetadataResponseContractToSliceMap(
  response: HubBatchMetadataBatchResponseContract
): ReadonlyMap<string, HubBatchMetadataFutureSlice> {
  return indexHubBatchMetadataFutureSlicesByFileId(response.slices);
}

/** Hub-Zeilen + Response-Vertrag → gemergte Projektionen (rein funktional, kein Fetch). */
export function mergeHubRowsWithBatchResponseContract(
  rows: readonly Pick<DocumentsHubAttachmentReadiness, "current_file_id">[],
  response: HubBatchMetadataBatchResponseContract
): HubBatchMetadataMergedProjection[] {
  const map = hubBatchMetadataResponseContractToSliceMap(response);
  return rows.map((row) => projectHubBatchMetadataMerged(row, map));
}

/** Request-Vertrag aus bereits normalisierten IDs (z. B. Ausgabe von normalizeHubBatchMetadataRequestFileIds). */
export function buildHubBatchMetadataBatchRequestContract(
  fileIds: readonly string[]
): HubBatchMetadataBatchRequestContract {
  return { fileIds: normalizeHubBatchMetadataRequestFileIds(fileIds) };
}
