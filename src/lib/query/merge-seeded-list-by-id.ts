/** Merge RSC seed with a longer client cache (load-more extras). */

export function mergeSeededListById<T extends { id: string }>(
  seed: T[],
  cached: T[] | undefined,
): T[] {
  if (!cached || cached.length <= seed.length) return seed;
  const seedById = new Map(seed.map((row) => [row.id, row]));
  return cached.map((row) => seedById.get(row.id) ?? row);
}

export function mergeSeededHasMore(input: {
  seedHasMore: boolean;
  cachedHasMore: boolean | undefined;
  seedLength: number;
  cachedLength: number | undefined;
}): boolean {
  const extrasExist = (input.cachedLength ?? 0) > input.seedLength;
  if (extrasExist) return input.cachedHasMore ?? input.seedHasMore;
  return input.seedHasMore;
}
