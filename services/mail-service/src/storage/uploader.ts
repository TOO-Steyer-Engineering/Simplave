/**
 * Upload von Attachment-Blobs zur storage-api (Bucket mail-attachments).
 * Pfad: tenant/<tenantId>/<messageId>/<attachmentId>
 * Dedup passiert eine Ebene hoeher ueber sha256 (vorhandener storage_path
 * wird wiederverwendet, ohne erneut hochzuladen).
 */

export type StorageConfig = {
  /** z. B. http://easyerp-storage:5000 (in easyerp-net) */
  storageUrl: string;
  /** service_role-JWT — nur fuer den Bucket-Upload verwendet */
  storageServiceKey: string;
};

export const MAIL_ATTACHMENTS_BUCKET = "mail-attachments";

export function attachmentStoragePath(tenantId: string, messageId: string, attachmentId: string): string {
  return `tenant/${tenantId}/${messageId}/${attachmentId}`;
}

export async function uploadAttachmentBlob(
  config: StorageConfig,
  path: string,
  content: Buffer,
  contentType: string,
): Promise<void> {
  const url = `${config.storageUrl.replace(/\/$/, "")}/object/${MAIL_ATTACHMENTS_BUCKET}/${path}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${config.storageServiceKey}`,
      "content-type": contentType || "application/octet-stream",
      "x-upsert": "true",
    },
    body: new Uint8Array(content),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`storage upload failed (${response.status}): ${body.slice(0, 300)}`);
  }
}

/** Laedt einen gespeicherten Blob (z. B. Anhang einer ausgehenden Mail) aus der storage-api. */
export async function downloadAttachmentBlob(
  config: StorageConfig,
  bucket: string,
  path: string,
): Promise<Buffer> {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const url = `${config.storageUrl.replace(/\/$/, "")}/object/authenticated/${encodeURIComponent(bucket)}/${encoded}`;
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${config.storageServiceKey}` },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`storage download failed (${response.status}): ${body.slice(0, 300)}`);
  }
  return Buffer.from(await response.arrayBuffer());
}
