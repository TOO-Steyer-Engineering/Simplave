export function filterFilesEntriesByQuery<T extends { name: string }>(
  entries: readonly T[],
  q: string,
): T[] {
  const needle = q.trim().toLowerCase();
  if (needle === "") return [...entries];
  return entries.filter((entry) => entry.name.toLowerCase().includes(needle));
}
