export function withSearchParam(
  pathname: string,
  search: string,
  key: string,
  value: string | null,
): string {
  const raw = search.startsWith("?") ? search.slice(1) : search;
  const next = new URLSearchParams(raw);
  if (value == null || value === "") next.delete(key);
  else next.set(key, value);
  const qs = next.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
