/**
 * P42c: Central attachment storage resolver.
 * Converts raw DB rows + Supabase Storage into normalised AttachmentViewModels.
 * Only called server-side – never import in client components.
 */

import type {
  AttachmentViewModel,
  AttachmentAvailabilityStatus,
  AttachmentSourceKind,
  RawAttachmentRow,
  StorageRef,
} from "./attachment-types";
import { createClient } from "@/lib/database/server";

/**
 * Parse a legacy `storage_path` string into bucket + objectPath.
 * Supports formats:
 *   "bucket-name/path/to/file.pdf"
 *   "/bucket-name/path/to/file.pdf"
 */
export function parseAttachmentStorageRef(
  storagePath: string | null | undefined
): StorageRef | null {
  if (!storagePath || storagePath.trim().length === 0) return null;

  const cleaned = storagePath.startsWith("/")
    ? storagePath.slice(1)
    : storagePath;
  const slashIdx = cleaned.indexOf("/");
  if (slashIdx <= 0 || slashIdx === cleaned.length - 1) return null;

  return {
    bucketName: cleaned.substring(0, slashIdx),
    objectPath: cleaned.substring(slashIdx + 1),
  };
}

/**
 * Normalise a StorageRef into a consistent format.
 */
export function normalizeAttachmentStorageRef(ref: StorageRef): StorageRef {
  return {
    bucketName: ref.bucketName.trim(),
    objectPath: ref.objectPath.replace(/\/+/g, "/").trim(),
  };
}

/**
 * Resolve download/preview URLs from Supabase Storage.
 * Returns null URLs when the object is missing or inaccessible.
 */
export async function resolveAttachmentUrls(
  ref: StorageRef,
  existingClient?: Awaited<ReturnType<typeof createClient>>,
): Promise<{
  downloadUrl: string | null;
  previewUrl: string | null;
  status: AttachmentAvailabilityStatus;
}> {
  try {
    const supabase = existingClient ?? (await createClient());
    const normalized = normalizeAttachmentStorageRef(ref);

    const { data, error } = await supabase.storage
      .from(normalized.bucketName)
      .createSignedUrl(normalized.objectPath, 3600, { download: true });

    if (error || !data?.signedUrl) {
      const errMsg = error?.message?.toLowerCase() ?? "";
      if (errMsg.includes("not found") || errMsg.includes("does not exist")) {
        return { downloadUrl: null, previewUrl: null, status: "missing_object" };
      }
      if (errMsg.includes("denied") || errMsg.includes("unauthorized") || errMsg.includes("policy")) {
        return { downloadUrl: null, previewUrl: null, status: "access_denied" };
      }
      return { downloadUrl: null, previewUrl: null, status: "missing_object" };
    }

    const { data: previewData } = await supabase.storage
      .from(normalized.bucketName)
      .createSignedUrl(normalized.objectPath, 3600);

    return {
      downloadUrl: data.signedUrl,
      previewUrl: previewData?.signedUrl ?? null,
      status: "available",
    };
  } catch {
    return { downloadUrl: null, previewUrl: null, status: "missing_object" };
  }
}

/**
 * Build a single AttachmentViewModel from a raw DB row.
 */
export async function buildAttachmentViewModel(
  row: RawAttachmentRow,
  documentType: string,
  documentId: string,
  sourceKind: AttachmentSourceKind = "document_attachment"
): Promise<AttachmentViewModel> {
  const ref = parseAttachmentStorageRef(row.storage_path);

  let availabilityStatus: AttachmentAvailabilityStatus = "unresolved";
  let downloadUrl: string | null = null;
  let previewUrl: string | null = null;
  let bucketName: string | null = null;
  let objectPath: string | null = null;

  if (!ref) {
    availabilityStatus = row.storage_path ? "invalid_reference" : "unresolved";
  } else {
    const normalized = normalizeAttachmentStorageRef(ref);
    bucketName = normalized.bucketName;
    objectPath = normalized.objectPath;

    const urls = await resolveAttachmentUrls(normalized);
    availabilityStatus = urls.status;
    downloadUrl = urls.downloadUrl;
    previewUrl = urls.previewUrl;
  }

  return {
    id: row.id,
    documentType,
    documentId,
    label: row.file_name,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    bucketName,
    objectPath,
    storageProvider: ref ? "supabase-storage" : "unknown",
    availabilityStatus,
    previewUrl,
    downloadUrl,
    uploadedAt: row.uploaded_at,
    uploadedBy: row.uploaded_by,
    sourceKind,
    category: null,
    categoryLabelKey: null,
    requirementCodes: [],
    isRequiredCandidate: false,
    requirementStatusSummary: null,
  };
}

/**
 * Resolve a list of raw attachment rows into normalised ViewModels.
 * Central entry point for all document detail pages.
 */
export async function normalizeDocumentAttachments(
  rows: RawAttachmentRow[],
  documentType: string,
  documentId: string,
  sourceKind: AttachmentSourceKind = "document_attachment"
): Promise<AttachmentViewModel[]> {
  return Promise.all(
    rows.map((row) => buildAttachmentViewModel(row, documentType, documentId, sourceKind))
  );
}

/**
 * Fetch attachments from core.files for a given document context.
 * Uses explicit file IDs when provided; otherwise resolves by finance storage path prefix.
 */
export async function fetchDocumentAttachments(
  documentType: string,
  documentId: string,
  fileIds: string[],
  tenantId?: string
): Promise<AttachmentViewModel[]> {
  const supabase = await createClient();
  let rows: RawAttachmentRow[] = [];

  if (fileIds.length > 0) {
    const { data } = await supabase
      .schema("core")
      .from("files")
      .select("id, storage_path, file_name, mime_type, size_bytes, uploaded_by, uploaded_at")
      .in("id", fileIds);
    rows = (data ?? []) as RawAttachmentRow[];
  } else if (tenantId) {
    const prefix = `finance-documents/${tenantId}/${documentType}/${documentId}/`;
    const { data } = await supabase
      .schema("core")
      .from("files")
      .select("id, storage_path, file_name, mime_type, size_bytes, uploaded_by, uploaded_at")
      .eq("tenant_id", tenantId)
      .like("storage_path", `${prefix}%`)
      .order("uploaded_at", { ascending: false });
    rows = (data ?? []) as RawAttachmentRow[];
  }

  if (rows.length === 0) return [];

  return normalizeDocumentAttachments(rows, documentType, documentId);
}
