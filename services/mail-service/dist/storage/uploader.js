/**
 * Upload von Attachment-Blobs zur storage-api (Bucket mail-attachments).
 * Pfad: tenant/<tenantId>/<messageId>/<attachmentId>
 * Dedup passiert eine Ebene hoeher ueber sha256 (vorhandener storage_path
 * wird wiederverwendet, ohne erneut hochzuladen).
 */
export const MAIL_ATTACHMENTS_BUCKET = "mail-attachments";
export function attachmentStoragePath(tenantId, messageId, attachmentId) {
    return `tenant/${tenantId}/${messageId}/${attachmentId}`;
}
export async function uploadAttachmentBlob(config, path, content, contentType) {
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
//# sourceMappingURL=uploader.js.map