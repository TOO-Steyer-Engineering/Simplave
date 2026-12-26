import type { SupabaseClient } from "@supabase/supabase-js";
import { getAttachmentRuleSet } from "@/lib/documents/attachment-category-rules";
import { getMissingRequirements } from "@/lib/documents/attachment-requirements";
import type { AttachmentViewModel } from "@/lib/documents/attachment-types";

type DocumentScanTarget = {
  documentType: string;
  schema: "finance";
  table: string;
  statusColumn: string;
  statuses: string[];
  targetStatus: string;
};

/** Belegtypen mit verpflichtenden Anlagen vor Statuswechsel (kanonische attachment-category-rules). */
const SCAN_TARGETS: DocumentScanTarget[] = [
  {
    documentType: "expense_receipt",
    schema: "finance",
    table: "expense_receipts",
    statusColumn: "status",
    statuses: ["submitted", "approved"],
    targetStatus: "approved",
  },
];

const SCAN_LIMIT_PER_TYPE = 150;

function attachmentFromFileRow(
  documentType: string,
  documentId: string,
  row: {
    id: string;
    file_name: string;
    mime_type: string | null;
    size_bytes: number | null;
    uploaded_at: string | null;
    uploaded_by: string | null;
  }
): AttachmentViewModel {
  const rule = getAttachmentRuleSet(documentType);
  return {
    id: row.id,
    documentType,
    documentId,
    label: row.file_name,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    bucketName: null,
    objectPath: null,
    storageProvider: "unknown",
    availabilityStatus: "available",
    previewUrl: null,
    downloadUrl: null,
    uploadedAt: row.uploaded_at,
    uploadedBy: row.uploaded_by,
    sourceKind: "document_attachment",
    category: rule.defaultCategory,
    categoryLabelKey: null,
    requirementCodes: [],
    isRequiredCandidate: false,
    requirementStatusSummary: null,
  };
}

function parseDocumentIdFromStoragePath(path: string, tenantId: string, documentType: string): string | null {
  const prefix = `finance-documents/${tenantId}/${documentType}/`;
  if (!path.startsWith(prefix)) return null;
  const rest = path.slice(prefix.length);
  const slash = rest.indexOf("/");
  return slash === -1 ? rest : rest.slice(0, slash);
}

/**
 * Zählt Belege mit fehlenden Pflicht-Anlagen (Upload-Blocker).
 * Leichtgewichtig: scannt Belegtypen mit verbindlichen attachment-category-rules.
 */
export async function countDocumentAttachmentBlockers(
  supabase: SupabaseClient,
  tenantId: string
): Promise<number> {
  let total = 0;

  for (const target of SCAN_TARGETS) {
    const { data: docs, error } = await supabase
      .schema(target.schema)
      .from(target.table)
      .select(`id, ${target.statusColumn}`)
      .eq("tenant_id", tenantId)
      .in(target.statusColumn, target.statuses)
      .limit(SCAN_LIMIT_PER_TYPE);

    if (error || !docs?.length) continue;

    const docIds = (docs as unknown as { id: string }[]).map((d) => d.id);
    const prefix = `finance-documents/${tenantId}/${target.documentType}/`;
    const { data: files } = await supabase
      .schema("core")
      .from("files")
      .select("id, storage_path, file_name, mime_type, size_bytes, uploaded_at, uploaded_by")
      .eq("tenant_id", tenantId)
      .like("storage_path", `${prefix}%`)
      .limit(2000);

    const attachmentsByDoc = new Map<string, AttachmentViewModel[]>();
    for (const file of files ?? []) {
      const path = (file as { storage_path: string | null }).storage_path ?? "";
      const docId = parseDocumentIdFromStoragePath(path, tenantId, target.documentType);
      if (!docId || !docIds.includes(docId)) continue;
      const list = attachmentsByDoc.get(docId) ?? [];
      list.push(
        attachmentFromFileRow(target.documentType, docId, file as Parameters<typeof attachmentFromFileRow>[2])
      );
      attachmentsByDoc.set(docId, list);
    }

    for (const doc of docs as unknown as { id: string }[]) {
      const attachments = attachmentsByDoc.get(doc.id) ?? [];
      const missing = getMissingRequirements(target.documentType, attachments, target.targetStatus);
      if (missing.some((m) => m.status === "missing" || m.status === "excess")) {
        total += 1;
      }
    }
  }

  return total;
}
