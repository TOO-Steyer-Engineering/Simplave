/**
 * Titel-Suche ohne Embeddings: Notizen, Dateien, Mail-Betreff.
 * Welle 4 — keyword, RLS bleibt beim Aufrufer.
 */

export type AtlasTitleHit = {
  source: "notes" | "files" | "mail";
  id: string;
  title: string;
  score: number;
};

export function scoreTitleMatch(query: string, title: string): number {
  const q = query.toLowerCase().trim();
  const t = title.toLowerCase().trim();
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.includes(q)) return 80 + Math.min(10, q.length);
  const tokens = q.split(/\s+/).filter((tok) => tok.length > 1);
  const hits = tokens.filter((tok) => t.includes(tok)).length;
  if (hits === 0) return 0;
  return Math.round((hits / tokens.length) * 60);
}

export function rankTitleHits(query: string, rows: Omit<AtlasTitleHit, "score">[]): AtlasTitleHit[] {
  return rows
    .map((row) => ({ ...row, score: scoreTitleMatch(query, row.title) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
}

export function formatTitleSearchBriefing(query: string, hits: AtlasTitleHit[]): string {
  if (hits.length === 0) {
    return `Keine Treffer für „${query}“ in Notizen, Dateinamen oder Mail-Betreff.`;
  }
  const lines = hits.map((h) => `- [${h.source}] ${h.title}`);
  return [`Suche „${query}“ (Titel, kein Volltext):`, ...lines].join("\n");
}

export function isTitleSearchQuery(message: string): boolean {
  return /(such|finde|wo ist|hast du).*(notiz|datei|mail|betreff)/i.test(message.trim());
}

export function extractTitleSearchQuery(message: string): string {
  return message
    .replace(/^(such|suche|finde|wo ist|hast du)\s+/i, "")
    .replace(/\b(notiz|notizen|datei|dateien|mail|mails|betreff)\b/gi, "")
    .trim();
}
