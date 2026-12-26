import { buildPortfolioTimelineWindow } from "@/lib/projects/portfolio-timeline-window";

export const PORTFOLIO_TIMELINE_PATH = "/dashboard/projects/portfolio/uebersicht";

/** Monate vor bzw. nach dem aktuellen Monat im Standardfenster. */
const MONTHS_BEFORE = 2;
const MONTHS_AFTER = 9;

function monthKey(year: number, monthIndex: number): string {
  const d = new Date(year, monthIndex, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function defaultTimelineMonths(today: Date): { from: string; to: string } {
  return {
    from: monthKey(today.getFullYear(), today.getMonth() - MONTHS_BEFORE),
    to: monthKey(today.getFullYear(), today.getMonth() + MONTHS_AFTER),
  };
}

export function resolveTimelineMonths(
  params: { from?: string; to?: string },
  today: Date,
): { from: string; to: string } {
  const from = params.from?.trim();
  const to = params.to?.trim();
  if (from && to && buildPortfolioTimelineWindow(from, to)) {
    return { from, to };
  }
  return defaultTimelineMonths(today);
}

export function portfolioTimelineUrl(
  params: { from?: string; to?: string },
  today: Date,
): string {
  const fallback = defaultTimelineMonths(today);
  const resolved = resolveTimelineMonths(params, today);
  if (resolved.from === fallback.from && resolved.to === fallback.to) {
    return PORTFOLIO_TIMELINE_PATH;
  }
  const sp = new URLSearchParams({ from: resolved.from, to: resolved.to });
  return `${PORTFOLIO_TIMELINE_PATH}?${sp.toString()}`;
}
