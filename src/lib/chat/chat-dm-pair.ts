export function sortedDmPair(a: string, b: string): { lo: string; hi: string } | null {
  if (a === b) return null;
  return a < b ? { lo: a, hi: b } : { lo: b, hi: a };
}
