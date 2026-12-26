/**
 * Serverseitige Runtime-Foundation für einen batch-orientierten Metadatenabruf (Hub-Kontext).
 * Nur mit Supabase-Client und tenant_id aufrufen — Auth/Gates liegen beim Aufrufer (Server Action o. ä.).
 *
 * Keine Signed URLs, kein AttachmentViewModel, keine Viewer-/Preview-Logik.
 * Nicht in Client-Komponenten importieren.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { HubBatchMetadataFutureSlice } from "./documents-hub-attachment-batch-metadata-foundation";
import {
  buildHubBatchMetadataBatchRequestContract,
  type HubBatchMetadataBatchRequestContract,
  type HubBatchMetadataBatchResponseContract,
} from "./documents-hub-attachment-batch-endpoint-contract";

/** Operationelles Limit für `.in()`-Batch; Anpassung nur mit Security-/Perf-Review. */
export const HUB_BATCH_METADATA_RUNTIME_MAX_FILE_IDS = 200;

export type HubBatchMetadataCoreFileRow = {
  id: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
};

export type HubBatchMetadataRuntimeFetchFailureCode = "limit_exceeded" | "database_error";

export type HubBatchMetadataRuntimeFetchSuccess = {
  ok: true;
  response: HubBatchMetadataBatchResponseContract;
  partial: boolean;
  missingFileIds: readonly string[];
};

export type HubBatchMetadataRuntimeFetchFailure = {
  ok: false;
  code: HubBatchMetadataRuntimeFetchFailureCode;
  message?: string;
};

export type HubBatchMetadataRuntimeFetchResult = HubBatchMetadataRuntimeFetchSuccess | HubBatchMetadataRuntimeFetchFailure;

export function validateHubBatchMetadataRuntimeRequest(
  request: HubBatchMetadataBatchRequestContract
): { ok: true } | { ok: false; code: "limit_exceeded" } {
  const normalized = buildHubBatchMetadataBatchRequestContract(request.fileIds).fileIds;
  if (normalized.length > HUB_BATCH_METADATA_RUNTIME_MAX_FILE_IDS) {
    return { ok: false, code: "limit_exceeded" };
  }
  return { ok: true };
}

/** DB-Zeile → Contract-Slice (displayName = file_name; keine Storage-URL-Auflösung). */
export function mapCoreFileRowToHubBatchMetadataSlice(row: HubBatchMetadataCoreFileRow): HubBatchMetadataFutureSlice {
  return {
    fileId: row.id,
    displayName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes != null ? Number(row.size_bytes) : null,
  };
}

export function computeHubBatchMetadataMissingFileIds(
  requestedNormalized: readonly string[],
  returnedIds: readonly string[]
): readonly string[] {
  const set = new Set(returnedIds);
  return requestedNormalized.filter((id) => !set.has(id));
}

/**
 * Ein Batch-Select auf core.files im Tenant — keine per-Zeilen-Loops über Dokumentzeilen.
 * Leere ID-Liste nach Normalisierung → leere slices (kein Fehler).
 */
export async function fetchHubBatchMetadataSlicesRuntime(
  supabase: SupabaseClient,
  tenantId: string,
  request: HubBatchMetadataBatchRequestContract
): Promise<HubBatchMetadataRuntimeFetchResult> {
  const normalized = buildHubBatchMetadataBatchRequestContract(request.fileIds).fileIds;

  if (normalized.length === 0) {
    return {
      ok: true,
      response: { slices: [] },
      partial: false,
      missingFileIds: [],
    };
  }

  const gate = validateHubBatchMetadataRuntimeRequest({ fileIds: normalized });
  if (!gate.ok) {
    return { ok: false, code: gate.code, message: "fileIds exceed HUB_BATCH_METADATA_RUNTIME_MAX_FILE_IDS" };
  }

  const { data, error } = await supabase
    .schema("core")
    .from("files")
    .select("id, file_name, mime_type, size_bytes")
    .eq("tenant_id", tenantId)
    .in("id", normalized);

  if (error) {
    return { ok: false, code: "database_error", message: error.message };
  }

  const rows = (data ?? []) as HubBatchMetadataCoreFileRow[];
  const slices = rows.map(mapCoreFileRowToHubBatchMetadataSlice);
  const returnedIds = rows.map((r) => r.id);
  const missingFileIds = computeHubBatchMetadataMissingFileIds(normalized, returnedIds);

  return {
    ok: true,
    response: { slices },
    partial: missingFileIds.length > 0,
    missingFileIds,
  };
}
