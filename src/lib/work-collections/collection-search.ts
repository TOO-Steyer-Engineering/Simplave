export type CollectionSearchRow = {
  name: string;
  description: string | null;
};

export function filterCollectionRows<T extends CollectionSearchRow>(
  rows: T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows;

  return rows.filter((row) => {
    const name = row.name.toLowerCase();
    const description = (row.description ?? "").toLowerCase();
    return name.includes(q) || description.includes(q);
  });
}
