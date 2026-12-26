/**
 * Ersetzt cid:-Referenzen in HTML durch Download-URLs lokaler Mail-Anhaenge.
 * Browser koennen cid: nicht laden; Outlook-Signaturen referenzieren Inline-Bilder so.
 */

export type CidRewriteAttachment = {
  id: string;
  filename: string;
  content_id?: string | null;
  download_status: string;
};

/** Normalisiert Content-ID / Dateiname fuer den Lookup (ohne cid:, ohne <>). */
export function normalizeMailCidToken(value: string): string {
  return value
    .replace(/^cid:/i, "")
    .replace(/^<|>$/g, "")
    .trim()
    .toLowerCase();
}

function attachmentUrl(id: string): string {
  return `/api/mail/attachments/${id}?inline=1`;
}

function buildCidUrlMap(attachments: readonly CidRewriteAttachment[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const attachment of attachments) {
    if (attachment.download_status !== "stored") continue;
    const url = attachmentUrl(attachment.id);
    if (attachment.content_id) {
      map.set(normalizeMailCidToken(attachment.content_id), url);
    }
    if (attachment.filename) {
      map.set(normalizeMailCidToken(attachment.filename), url);
    }
  }
  return map;
}

/**
 * Ersetzt cid:… in Attributen und CSS url() durch Anhang-URLs.
 * Unbekannte / noch nicht gespeicherte Referenzen bleiben unveraendert.
 */
export function rewriteMailCidReferences(
  html: string,
  attachments: readonly CidRewriteAttachment[],
): string {
  if (!html || attachments.length === 0) return html;
  const map = buildCidUrlMap(attachments);
  if (map.size === 0) return html;

  return html.replace(/cid:([^"'()\s>]+)/gi, (full, rawCid: string) => {
    const url = map.get(normalizeMailCidToken(rawCid));
    return url ?? full;
  });
}
