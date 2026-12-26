import { periodEndExclusive } from "@/lib/finance/budget-vs-actual-service";
import { normalizePeriodStartFromYearMonth } from "@/lib/finance/plan-budget-lines-validation";

export function isValidYearMonth(value: string): boolean {
  return /^(\d{4})-(\d{2})$/.test(value.trim());
}

/** Normalisiert Von/Bis (YYYY-MM); fehlendes Bis = Von; tauscht bei Von > Bis. */
export function normalizeMonthRange(
  monthFrom: string | undefined | null,
  monthTo: string | undefined | null,
): { monthFrom: string; monthTo: string } | null {
  const fromRaw = monthFrom?.trim() ?? "";
  if (!isValidYearMonth(fromRaw)) return null;
  const toRaw = monthTo?.trim() ?? "";
  const monthToNorm = isValidYearMonth(toRaw) ? toRaw : fromRaw;
  if (fromRaw <= monthToNorm) {
    return { monthFrom: fromRaw, monthTo: monthToNorm };
  }
  return { monthFrom: monthToNorm, monthTo: fromRaw };
}

export function monthRangeToPeriodBounds(
  monthFrom: string,
  monthTo: string,
): { periodStart: string; periodEndExclusive: string } | null {
  const periodStart = normalizePeriodStartFromYearMonth(monthFrom);
  const monthToStart = normalizePeriodStartFromYearMonth(monthTo);
  if (!periodStart || !monthToStart) return null;
  const endExclusive = periodEndExclusive(monthToStart);
  if (!endExclusive) return null;
  return { periodStart, periodEndExclusive: endExclusive };
}

export type ResolvedMonthRangeBounds = {
  monthFrom: string;
  monthTo: string;
  periodStart: string;
  periodEndExclusive: string;
};

/** Optionaler Zeitraumfilter (Plan-Liste); leer = kein Filter. */
export function resolveOptionalMonthRangeBounds(
  monthFrom?: string | null,
  monthTo?: string | null,
): ResolvedMonthRangeBounds | null {
  if (!monthFrom?.trim()) return null;
  const range = normalizeMonthRange(monthFrom, monthTo);
  if (!range) return null;
  const bounds = monthRangeToPeriodBounds(range.monthFrom, range.monthTo);
  if (!bounds) return null;
  return { ...range, ...bounds };
}

/** Pflicht-Monat (BvA): yearMonth = Von, yearMonthEnd optional = Bis. */
export function resolveBudgetVsActualPeriodBounds(
  yearMonth: string,
  yearMonthEnd?: string | null,
): ResolvedMonthRangeBounds | null {
  const range = normalizeMonthRange(yearMonth, yearMonthEnd ?? yearMonth);
  if (!range) return null;
  const bounds = monthRangeToPeriodBounds(range.monthFrom, range.monthTo);
  if (!bounds) return null;
  return { ...range, ...bounds };
}
