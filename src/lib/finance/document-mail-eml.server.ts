import "server-only";

import MailComposer from "nodemailer/lib/mail-composer";

import type { FinanceDocumentMail } from "./document-mail.server";

/**
 * Fertige Mail als .eml mit `X-Unsent: 1`: Outlook, Apple Mail und Thunderbird öffnen sie
 * als Entwurf zum Senden, mit dem PDF im Anhang.
 */
/** `pdf` null: Mail ohne Anhang (z. B. Zahlungserinnerung ohne Rechnung). */
export function buildFinanceDocumentEml(mail: FinanceDocumentMail, pdf: Uint8Array | null): Promise<Buffer> {
  const composer = new MailComposer({
    from: mail.sender.email ? { name: mail.sender.name || mail.sender.email, address: mail.sender.email } : undefined,
    to: mail.to.map((r) => (r.name ? { name: r.name, address: r.address } : r.address)),
    subject: mail.subject,
    text: mail.bodyText,
    headers: { "X-Unsent": "1" },
    attachments: pdf ? [{ filename: mail.fileName, content: Buffer.from(pdf), contentType: "application/pdf" }] : [],
  });
  return new Promise((resolve, reject) => {
    composer.compile().build((err, message) => (err ? reject(err) : resolve(message)));
  });
}
