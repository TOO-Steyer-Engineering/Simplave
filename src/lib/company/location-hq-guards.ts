/**
 * HQF-04: Auf `/company/locations` dürfen keine HQ-Zeilen angelegt oder als HQ mutiert werden.
 */
export function isHqLocationType(type: string | null | undefined): boolean {
  return (type ?? "").trim().toLowerCase() === "hq";
}
