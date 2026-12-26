import MailComposer from "nodemailer/lib/mail-composer/index.js";

import type { OutgoingMessage } from "../providers/provider.js";

/**
 * Baut aus einer OutgoingMessage die vollstaendige RFC-5322-Rohnachricht.
 * Wird fuer EWS (CreateItem mit MimeContent) und als SMTP-Payload genutzt,
 * damit alle Provider exakt dieselbe Nachricht versenden.
 */
/** `headers`: zusätzliche Kopfzeilen, z. B. `X-Unsent: 1` für Entwürfe (Outlook öffnet sie zum Senden). */
export async function buildRawMime(
  message: OutgoingMessage,
  headers?: Record<string, string>,
): Promise<Buffer> {
  const composer = new MailComposer({
    headers,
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
      contentDisposition: att.inline ? ("inline" as const) : ("attachment" as const),
    })),
  });

  return new Promise((resolve, reject) => {
    composer.compile().build((err, buffer) => {
      if (err) reject(err);
      else resolve(buffer);
    });
  });
}
