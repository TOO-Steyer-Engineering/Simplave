export const TASK_TAG_MAX_LENGTH = 32;
export const TASK_TAG_MAX_COUNT = 20;

export type NormalizeTaskTagsResult =
  | { ok: true; tags: string[] }
  | { ok: false; error: "tag_too_long" | "tag_limit" };

export function normalizeTaskTags(input: string[]): NormalizeTaskTagsResult {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.length > TASK_TAG_MAX_LENGTH) return { ok: false, error: "tag_too_long" };
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(trimmed);
  }
  if (tags.length > TASK_TAG_MAX_COUNT) return { ok: false, error: "tag_limit" };
  return { ok: true, tags };
}

/** Distinct-Tags für Filter/Vorschläge — kein 20er-Limit, zu lange Tags einzeln überspringen. */
export function collectDistinctTaskTags(input: string[]): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const raw of input) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.length > TASK_TAG_MAX_LENGTH) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(trimmed);
  }
  return tags;
}
