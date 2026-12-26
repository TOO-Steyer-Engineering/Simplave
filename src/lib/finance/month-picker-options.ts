import { isValidYearMonth } from "@/lib/finance/finance-month-range";

/** `YYYY-MM-DD` oder `YYYY-MM` → `YYYY-MM`. */
export function periodStartToYearMonth(periodStart: string): string | null {
  const trimmed = periodStart.trim();
  if (isValidYearMonth(trimmed)) return trimmed;
  const match = /^(\d{4}-\d{2})-\d{2}/.exec(trimmed);
  return match ? match[1]! : null;
}

export function uniqueSortedYearMonths(values: Iterable<string>): string[] {
  const set = new Set<string>();
  for (const value of values) {
    const ym = periodStartToYearMonth(value) ?? (isValidYearMonth(value) ? value.trim() : null);
    if (ym) set.add(ym);
  }
  return [...set].sort();
}

export function yearsFromYearMonths(months: string[]): number[] {
  return [...new Set(months.map((m) => parseInt(m.slice(0, 4), 10)))].sort((a, b) => a - b);
}

/** Monatsindizes 0–11 für ein Jahr, sortiert. */
export function monthIndicesForYear(yearMonths: string[], year: number): number[] {
  const prefix = `${year}-`;
  return yearMonths
    .filter((m) => m.startsWith(prefix))
    .map((m) => parseInt(m.slice(5, 7), 10) - 1)
    .sort((a, b) => a - b);
}

export type RestrictedYearMonths = {
  restricted: boolean;
  yearMonths: string[];
};

/** Erstes wählbares Jahr im unbeschränkten MonthPicker (Firmenstart). */
export const MONTH_PICKER_START_YEAR = 2024;

/** Jahre von Firmenstart bis zum aktuellen Kalenderjahr (keine Zukunft). */
export function unrestrictedPickerYears(now: Date = new Date()): number[] {
  const maxYear = now.getFullYear();
  const minYear = Math.min(MONTH_PICKER_START_YEAR, maxYear);
  return Array.from({ length: maxYear - minYear + 1 }, (_, index) => minYear + index);
}

/**
 * `availableMonths === undefined` → voller Bereich (2024–aktuelles Jahr, alle Monate).
 * Sonst nur übergebene Monate (+ aktueller Wert falls noch nicht enthalten).
 */
export function resolveRestrictedYearMonths(
  availableMonths: string[] | undefined,
  currentValue: string,
): RestrictedYearMonths {
  if (availableMonths === undefined) {
    return { restricted: false, yearMonths: [] };
  }

  let yearMonths =
    availableMonths.length > 0 ? uniqueSortedYearMonths(availableMonths) : [];

  if (currentValue && isValidYearMonth(currentValue)) {
    yearMonths = uniqueSortedYearMonths([...yearMonths, currentValue]);
  }

  if (yearMonths.length === 0) {
    yearMonths = [new Date().toISOString().slice(0, 7)];
  }

  return { restricted: true, yearMonths };
}

export function clampMonthYearToYearMonths(
  yearMonths: string[],
  month: number,
  year: number,
): { month: number; year: number } {
  const years = yearsFromYearMonths(yearMonths);
  let nextYear = years.includes(year) ? year : (years[years.length - 1] ?? year);
  const months = monthIndicesForYear(yearMonths, nextYear);
  const nextMonth = months.includes(month) ? month : (months[0] ?? month);
  return { month: nextMonth, year: nextYear };
}
