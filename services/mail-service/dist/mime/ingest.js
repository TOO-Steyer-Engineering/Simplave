import { simpleParser } from "mailparser";
const SNIPPET_LENGTH = 200;
function toAddressList(input) {
    if (!input)
        return [];
    const objects = Array.isArray(input) ? input : [input];
    const out = [];
    for (const obj of objects) {
        for (const value of obj.value) {
            if (value.address) {
                out.push({ address: value.address.toLowerCase(), name: value.name || null });
            }
        }
    }
    return out;
}
function buildSnippet(text, html) {
    const source = text ?? (html ? html.replace(/<[^>]+>/g, " ") : "");
    return source.replace(/\s+/g, " ").trim().slice(0, SNIPPET_LENGTH);
}
/** Header, die wir strukturiert aufheben (Rest bleibt in der Rohnachricht). */
const KEPT_HEADERS = ["message-id", "in-reply-to", "list-id", "auto-submitted", "x-priority", "return-path"];
export async function normalizeMimeMessage(raw) {
    const parsed = await simpleParser(raw, { skipImageLinks: true });
    const references = Array.isArray(parsed.references)
        ? parsed.references
        : parsed.references
            ? [parsed.references]
            : [];
    const headers = {};
    for (const key of KEPT_HEADERS) {
        const value = parsed.headers.get(key);
        if (typeof value === "string")
            headers[key] = value;
    }
    const bodyText = parsed.text?.trim() || null;
    const bodyHtml = typeof parsed.html === "string" && parsed.html.length > 0 ? parsed.html : null;
    return {
        internetMessageId: parsed.messageId ?? null,
        inReplyTo: parsed.inReplyTo ?? null,
        references,
        subject: parsed.subject ?? "",
        from: toAddressList(parsed.from)[0] ?? null,
        to: toAddressList(parsed.to),
        cc: toAddressList(parsed.cc),
        bcc: toAddressList(parsed.bcc),
        replyTo: toAddressList(parsed.replyTo),
        date: parsed.date ?? null,
        bodyText,
        bodyHtml,
        snippet: buildSnippet(bodyText, bodyHtml),
        attachments: parsed.attachments.map((att) => ({
            filename: att.filename ?? "attachment",
            contentType: att.contentType ?? "application/octet-stream",
            sizeBytes: att.size ?? att.content.length,
            contentId: att.contentId ?? null,
            isInline: att.contentDisposition === "inline" || Boolean(att.related),
            content: att.content,
        })),
        sizeBytes: raw.length,
        headers,
    };
}
//# sourceMappingURL=ingest.js.map