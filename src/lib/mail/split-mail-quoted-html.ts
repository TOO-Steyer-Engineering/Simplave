export type MailQuotedSplit = {
  currentHtml: string;
  quotedHtml: string | null;
  quotedMeta: { from: string | null; dateLabel: string | null };
};

const DIV_RPLY_FWD_MSG_RE = /<div\b[^>]*\bid\s*=\s*["']divRplyFwdMsg["'][^>]*>/i;
const BLOCKQUOTE_RE = /<blockquote\b/i;
const HR_RE = /<hr\b[^>]*>/gi;
const QUOTED_HEADER_RE = /(?:Von|From|Gesendet|Sent)\s*:/i;

const FROM_META_RE = /(?:Von|From)\s*:\s*([^\n<]+)/i;
const DATE_META_RE = /(?:Gesendet|Sent)\s*:\s*([^\n<]+)/i;

function findSplitIndex(html: string): number {
  const divMatch = DIV_RPLY_FWD_MSG_RE.exec(html);
  if (divMatch) return divMatch.index;

  const blockquoteMatch = BLOCKQUOTE_RE.exec(html);
  if (blockquoteMatch) return blockquoteMatch.index;

  let hrMatch: RegExpExecArray | null;
  HR_RE.lastIndex = 0;
  while ((hrMatch = HR_RE.exec(html)) !== null) {
    const afterHr = html.slice(hrMatch.index + hrMatch[0].length, hrMatch.index + hrMatch[0].length + 400);
    if (QUOTED_HEADER_RE.test(afterHr)) {
      return hrMatch.index;
    }
  }

  return -1;
}

function stripTagsForMeta(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ");
}

function extractQuotedMeta(quotedHtml: string): { from: string | null; dateLabel: string | null } {
  const text = stripTagsForMeta(quotedHtml);
  const fromMatch = FROM_META_RE.exec(text);
  const dateMatch = DATE_META_RE.exec(text);
  return {
    from: fromMatch?.[1]?.trim() ?? null,
    dateLabel: dateMatch?.[1]?.trim() ?? null,
  };
}

export function splitMailQuotedHtml(html: string): MailQuotedSplit {
  const splitIndex = findSplitIndex(html);
  if (splitIndex < 0) {
    return {
      currentHtml: html,
      quotedHtml: null,
      quotedMeta: { from: null, dateLabel: null },
    };
  }

  const currentHtml = html.slice(0, splitIndex);
  const quotedHtml = html.slice(splitIndex);
  return {
    currentHtml,
    quotedHtml,
    quotedMeta: extractQuotedMeta(quotedHtml),
  };
}
