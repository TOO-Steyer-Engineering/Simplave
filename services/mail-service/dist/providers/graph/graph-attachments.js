const FILE_ATTACHMENT = "#microsoft.graph.fileAttachment";
export function mapGraphAttachmentItems(items) {
    const out = [];
    for (const item of items) {
        if (item["@odata.type"] !== FILE_ATTACHMENT)
            continue;
        if (!item.contentBytes || !item.name)
            continue;
        const content = Buffer.from(item.contentBytes, "base64");
        out.push({
            filename: item.name,
            contentType: item.contentType ?? "application/octet-stream",
            sizeBytes: item.size ?? content.length,
            contentId: item.contentId ?? null,
            isInline: item.isInline ?? false,
            content,
        });
    }
    return out;
}
function attachmentDedupeKey(attachment) {
    if (attachment.contentId)
        return `cid:${attachment.contentId}`;
    return `fn:${attachment.filename}:${attachment.sizeBytes}`;
}
export function mergeNormalizedAttachments(mime, graph) {
    const merged = [...mime];
    const seen = new Set(mime.map(attachmentDedupeKey));
    for (const attachment of graph) {
        const key = attachmentDedupeKey(attachment);
        if (seen.has(key))
            continue;
        seen.add(key);
        merged.push(attachment);
    }
    return merged;
}
//# sourceMappingURL=graph-attachments.js.map