import { simpleParser, type AddressObject, type ParsedMail } from "mailparser";

/**
 * MIME-Normalisierung: Rohnachricht -> flaches, DB-nahes Format.
 * Genau eine Wahrheit fuer Parsing (alle Provider liefern raw RFC 5322).
 */

export type NormalizedAddress = { address: string; name: string | null };

export type NormalizedAttachment = {
  filename: string;
  contentType: string;
  sizeBytes: number;
  contentId: string | null;
  isInline: boolean;
  content: Buffer;
};

export type NormalizedMessage = {
  internetMessageId: string | null;
  inReplyTo: string | null;
  references: string[];
  subject: string;
  from: NormalizedAddress | null;
  to: NormalizedAddress[];
  cc: NormalizedAddress[];
  bcc: NormalizedAddress[];
  replyTo: NormalizedAddress[];
  date: Date | null;
  bodyText: string | null;
  bodyHtml: string | null;
  snippet: string;
  attachments: NormalizedAttachment[];
  sizeBytes: number;
  headers: Record<string, string>;
};

const SNIPPET_LENGTH = 200;

function toAddressList(input: AddressObject | AddressObject[] | undefined): NormalizedAddress[] {
  if (!input) return [];
  const objects = Array.isArray(input) ? input : [input];
  const out: NormalizedAddress[] = [];
  for (const obj of objects) {
    for (const value of obj.value) {
      if (value.address) {
        out.push({ address: value.address.toLowerCase(), name: value.name || null });
      }
    }
  }
  return out;
}

function buildSnippet(text: string | null, html: string | null): string {
  const source = text ?? (html ? html.replace(/<[^>]+>/g, " ") : "");
  return source.replace(/\s+/g, " ").trim().slice(0, SNIPPET_LENGTH);
}

/** Header, die wir strukturiert aufheben (Rest bleibt in der Rohnachricht). */
const KEPT_HEADERS = ["message-id", "in-reply-to", "list-id", "auto-submitted", "x-priority", "return-path"];

export async function normalizeMimeMessage(raw: Buffer): Promise<NormalizedMessage> {
  const parsed: ParsedMail = await simpleParser(raw, { skipImageLinks: true });

  const references = Array.isArray(parsed.references)
    ? parsed.references
    : parsed.references
      ? [parsed.references]
      : [];

  const headers: Record<string, string> = {};
  for (const key of KEPT_HEADERS) {
    const value = parsed.headers.get(key);
    if (typeof value === "string") headers[key] = value;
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
