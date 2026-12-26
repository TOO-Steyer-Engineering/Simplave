/**
 * Startet unabhängige Layout-Loads gleichzeitig.
 * Verhindert den sequentiellen Wasserfall im Main-Layout.
 */
export async function loadMainLayoutChromeParallel<
  L extends Record<string, () => Promise<unknown>>,
>(loaders: L): Promise<{ [K in keyof L]: Awaited<ReturnType<L[K]>> }> {
  const keys = Object.keys(loaders) as (keyof L)[];
  const values = await Promise.all(keys.map((key) => loaders[key]()));
  const out = {} as { [K in keyof L]: Awaited<ReturnType<L[K]>> };
  keys.forEach((key, index) => {
    out[key] = values[index] as Awaited<ReturnType<L[typeof key]>>;
  });
  return out;
}
