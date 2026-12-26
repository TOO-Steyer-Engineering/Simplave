import type { NavSibling } from "@/lib/nav/collect-nav-siblings";

export function pillsAlreadyAreSiblings(
  pillHrefs: readonly string[] | undefined,
  siblings: readonly NavSibling[],
): boolean {
  if (!pillHrefs?.length || siblings.length === 0) return false;
  const pills = new Set(pillHrefs);
  const sibs = new Set(siblings.map((s) => s.href));
  const allPillsInSibs = [...pills].every((href) => sibs.has(href));
  const allSibsInPills = [...sibs].every((href) => pills.has(href));
  return allPillsInSibs || allSibsInPills;
}
