import MailComposer from "nodemailer/lib/mail-composer/index.js";
/**
 * Baut aus einer OutgoingMessage die vollstaendige RFC-5322-Rohnachricht.
 * Wird fuer EWS (CreateItem mit MimeContent) und als SMTP-Payload genutzt,
 * damit alle Provider exakt dieselbe Nachricht versenden.
 */
export async function buildRawMime(message) {
    const composer = new MailComposer({
        from: message.from.name
            ? { name: message.from.name, address: message.from.address }
            : message.from.address,
        to: message.to.map((r) => (r.name ? { name: r.name, address: r.address } : r.address)),
        cc: message.cc?.map((r) => (r.name ? { name: r.name, address: r.address } : r.address)),
        bcc: message.bcc?.map((r) => (r.name ? { name: r.name, address: r.address } : r.address)),
        replyTo: message.replyTo ?? undefined,
        subject: message.subject,
        text: message.text ?? undefined,
        html: message.html ?? undefined,
        inReplyTo: message.inReplyTo ?? undefined,
        references: message.references?.length ? message.references.join(" ") : undefined,
        attachments: message.attachments?.map((att) => ({
            filename: att.filename,
            contentType: att.contentType,
            content: att.content,
            cid: att.contentId ?? undefined,
            contentDisposition: att.inline ? "inline" : "attachment",
        })),
    });
    return new Promise((resolve, reject) => {
        composer.compile().build((err, buffer) => {
            if (err)
                reject(err);
            else
                resolve(buffer);
        });
    });
}
//# sourceMappingURL=compose.js.map