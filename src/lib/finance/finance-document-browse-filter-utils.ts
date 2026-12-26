/** Betrag-Filter: Eingabe in Hauptwährung (z. B. EUR), Vergleich mit Minor-Werten. */
export function parseFinanceAmountFilterInput(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

export function matchesFinanceAmountRange(
  minor: number | null | undefined,
  minInput: string,
  maxInput: string,
): boolean {
  if (minor == null) return !minInput.trim() && !maxInput.trim();
  const min = parseFinanceAmountFilterInput(minInput);
  const max = parseFinanceAmountFilterInput(maxInput);
  if (min != null && minor < min) return false;
  if (max != null && minor > max) return false;
  return true;
}

export function dateInFinanceBrowseRange(
  dateStr: string | null | undefined,
  from: string,
  to: string,
): boolean {
  if (!from && !to) return true;
  if (!dateStr) return false;
  const d = dateStr.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export type FinanceDateRangeFilter = { from: string; to: string };

export const EMPTY_DATE_RANGE: FinanceDateRangeFilter = { from: "", to: "" };

export function isFinanceDateRangeActive(range: FinanceDateRangeFilter): boolean {
  return Boolean(range.from || range.to);
}

export type FinanceBrowseSortOrder = "asc" | "desc";

export function compareFinanceBrowseValues(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
  order: FinanceBrowseSortOrder,
): number {
  const aEmpty = a == null || (typeof a === "string" && a.trim() === "");
  const bEmpty = b == null || (typeof b === "string" && b.trim() === "");
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let cmp = 0;
  if (typeof a === "number" && typeof b === "number") {
    cmp = a - b;
  } else {
    cmp = String(a).localeCompare(String(b), undefined, { numeric: true });
  }
  return order === "desc" ? -cmp : cmp;
}
