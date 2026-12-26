/**
 * Hub `?tab=` von Legacy-Seiten-SearchParams trennen, damit eingebettete
 * Listen ihre eigenen Query-Keys behalten (create, ok, …).
 */
export async function hubEmbedSearchParams(
  searchParams: Promise<Record<string, string | string[] | undefined>> | Record<string, string | string[] | undefined>,
  overrides?: Record<string, string | undefined>,
): Promise<Record<string, string | string[] | undefined>> {
  const sp = await Promise.resolve(searchParams);
  const next: Record<string, string | string[] | undefined> = { ...sp };
  delete next.tab;
  delete next.section;
  if (overrides) {
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete next[key];
      else next[key] = value;
    }
  }
  return next;
}
