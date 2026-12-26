export const ATLAS_CREATE_PREFILL_KEYS = [
  "company",
  "contact",
  "title",
  "name",
  "subject",
  "to",
] as const;

export function atlasCreateHref(path: string, prefill: Record<string, string> = {}): string {
  const params = new URLSearchParams();
  params.set("create", "1");
  for (const [key, value] of Object.entries(prefill)) {
    const trimmed = value.trim();
    if (trimmed) params.set(key, trimmed);
  }
  return `${path}?${params.toString()}`;
}

export function parseAtlasCreateQuery(search: string | URLSearchParams): {
  shouldOpen: boolean;
  prefill: Record<string, string>;
} {
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;
  const prefill: Record<string, string> = {};
  for (const key of ATLAS_CREATE_PREFILL_KEYS) {
    const value = params.get(key)?.trim();
    if (value) prefill[key] = value;
  }
  return { shouldOpen: params.get("create") === "1", prefill };
}
