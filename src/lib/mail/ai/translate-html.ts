const LOCALE_LANGUAGE_NAMES: Record<string, string> = {
  de: "Deutsch",
  en: "Englisch",
  fr: "Französisch",
  it: "Italienisch",
  es: "Spanisch",
  nl: "Niederländisch",
  pl: "Polnisch",
  ru: "Russisch",
};

const SKIP_TAGS = new Set(["script", "style", "noscript", "textarea"]);

/** Locale wie de-AT → Deutsch; ausgeschriebene Namen bleiben. */
export function resolveTranslateLanguage(targetLang: string | undefined): string {
  const raw = (targetLang ?? "de").trim() || "de";
  if (/^[a-z]{2}([-_][A-Za-z]{2,8})?$/u.test(raw)) {
    const base = raw.split(/[-_]/u)[0]?.toLowerCase() ?? "de";
    return LOCALE_LANGUAGE_NAMES[base] ?? "Deutsch";
  }
  return raw;
}

const LANGUAGE_NAME_TO_CODE: Record<string, string> = {
  deutsch: "de",
  englisch: "en",
  französisch: "fr",
  franzoesisch: "fr",
  italienisch: "it",
  spanisch: "es",
  niederländisch: "nl",
  niederlaendisch: "nl",
  polnisch: "pl",
  russisch: "ru",
};

export function resolveTranslateLangCode(targetLang: string | undefined): string {
  const raw = (targetLang ?? "de").trim() || "de";
  if (/^[a-z]{2}([-_][A-Za-z]{2,8})?$/u.test(raw)) {
    return (raw.split(/[-_]/u)[0] ?? "de").toLowerCase();
  }
  return LANGUAGE_NAME_TO_CODE[raw.toLowerCase()] ?? "de";
}

/** Entfernt ```html-Zaeune, die kleine Modelle oft um die Antwort legen. */
export function unwrapLlmHtml(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:html|json)?\s*([\s\S]*?)\s*```$/iu);
  if (fenced?.[1]) return fenced[1].trim();
  return trimmed.replace(/^```(?:html|json)?\s*/iu, "").replace(/\s*```$/u, "").trim();
}

export function chunkItems<T>(items: T[], size: number): T[][] {
  if (size <= 0) return [items];
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

/** Weniger LLM-Runden: kurze Linktexte und Satzstuecke zusammenpacken. */
export function packSegmentGroups(
  segments: string[],
  opts: { maxChars?: number; maxItems?: number } = {},
): string[][] {
  const maxChars = opts.maxChars ?? 900;
  const maxItems = opts.maxItems ?? 18;
  const groups: string[][] = [];
  let current: string[] = [];
  let size = 0;
  for (const segment of segments) {
    const extra = segment.length + 4;
    if (current.length > 0 && (current.length >= maxItems || size + extra > maxChars)) {
      groups.push(current);
      current = [];
      size = 0;
    }
    current.push(segment);
    size += extra;
  }
  if (current.length > 0) groups.push(current);
  return groups;
}

/**
 * Läuft über sichtbare Textstücke zwischen Tags — ohne jsdom/domino, damit
 * die Next-Server-Bundle den Parser nicht zerlegt.
 */
function rewriteVisibleText(html: string, replace: (text: string) => string): string {
  let cursor = 0;
  let skipTag: string | null = null;
  const out: string[] = [];

  while (cursor < html.length) {
    if (html[cursor] !== "<") {
      const nextTag = html.indexOf("<", cursor);
      const end = nextTag < 0 ? html.length : nextTag;
      const text = html.slice(cursor, end);
      out.push(skipTag ? text : replace(text));
      cursor = end;
      continue;
    }

    const close = html.indexOf(">", cursor);
    if (close < 0) {
      out.push(html.slice(cursor));
      break;
    }
    const rawTag = html.slice(cursor, close + 1);
    const nameMatch = rawTag.match(/^<\/?\s*([A-Za-z][\w:-]*)/u);
    const name = nameMatch?.[1]?.toLowerCase() ?? "";
    const isClose = rawTag.startsWith("</");

    if (skipTag) {
      if (isClose && name === skipTag) skipTag = null;
    } else if (!isClose && SKIP_TAGS.has(name) && !rawTag.endsWith("/>")) {
      skipTag = name;
    }

    out.push(rawTag);
    cursor = close + 1;
  }

  return out.join("");
}

export function collectTranslateSegments(html: string): string[] {
  const segments: string[] = [];
  rewriteVisibleText(html, (text) => {
    if (isTranslatableSegment(text)) segments.push(text.trim());
    return text;
  });
  return segments;
}

export function applyTranslatedSegments(html: string, translated: string[]): string {
  let index = 0;
  return rewriteVisibleText(html, (original) => {
    if (!isTranslatableSegment(original)) return original;
    const next = translated[index];
    index += 1;
    if (typeof next !== "string") return original;
    const leading = original.match(/^\s*/u)?.[0] ?? "";
    const trailing = original.match(/\s*$/u)?.[0] ?? "";
    return `${leading}${next.trim()}${trailing}`;
  });
}

const SHORT_ORIGINAL_FILL = 40;

export function parseTranslatedSegmentList(
  raw: string,
  expectedCount: number,
  originals: string[] = [],
): string[] | null {
  const parsed = extractJsonObject(raw);
  if (!parsed || typeof parsed !== "object" || !Array.isArray((parsed as { t?: unknown }).t)) {
    return null;
  }
  const items = (parsed as { t: unknown[] }).t.map((entry) =>
    String(entry ?? "")
      .replace(/^\d+[.)]\s+/u, "")
      .trim(),
  );
  const out: string[] = [];
  for (let index = 0; index < expectedCount; index += 1) {
    const next = items[index]?.trim() || "";
    if (next) {
      out.push(next);
      continue;
    }
    const original = (originals[index] ?? "").trim();
    if (original && original.length <= SHORT_ORIGINAL_FILL) {
      out.push(original);
      continue;
    }
    return null;
  }
  return out;
}

export function isEchoTranslation(originals: string[], translated: string[]): boolean {
  let comparable = 0;
  let echoes = 0;
  for (let index = 0; index < originals.length; index += 1) {
    const original = originals[index]?.trim() ?? "";
    const next = translated[index]?.trim() ?? "";
    if (original.length < 12) continue;
    comparable += 1;
    if (normalizeForEcho(original) === normalizeForEcho(next)) echoes += 1;
  }
  return comparable >= 1 && echoes === comparable;
}

function normalizeForEcho(value: string): string {
  return value.toLowerCase().replace(/\s+/gu, " ").trim();
}

function isTranslatableSegment(text: string): boolean {
  const decoded = decodeBasicEntities(text)
    .replace(/\u00a0/gu, " ")
    .trim();
  if (!decoded) return false;
  if (!/\p{L}/u.test(decoded)) return false;
  if (/^https?:\/\//iu.test(decoded)) return false;
  if (/^www\./iu.test(decoded)) return false;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(decoded)) return false;
  const letters = decoded.replace(/[^\p{L}]/gu, "");
  if (letters.length >= 12 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
    return false;
  }
  return true;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/giu, "\u00a0")
    .replace(/&amp;/giu, "&")
    .replace(/&lt;/giu, "<")
    .replace(/&gt;/giu, ">")
    .replace(/&quot;/giu, '"')
    .replace(/&#(\d+);/gu, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/giu, (_, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

function extractJsonObject(raw: string): unknown | null {
  const unwrapped = unwrapLlmHtml(raw);
  try {
    return JSON.parse(unwrapped) as unknown;
  } catch {
    const match = unwrapped.match(/\{[\s\S]*\}/u);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as unknown;
    } catch {
      return null;
    }
  }
}
