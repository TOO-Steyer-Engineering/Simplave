import type { TimelineMonth } from "@/lib/projects/portfolio-timeline-window";

export type TimelineScaleBand = {
  key: string;
  leftPct: number;
  widthPct: number;
};

export type TimelineScaleGrain = "month" | "quarter" | "year";

export type TimelineScaleOverview = {
  grain: TimelineScaleGrain;
  years: TimelineScaleBand[];
  quarters: TimelineScaleBand[];
};

const MONTH_LABEL_MAX = 4;
const QUARTER_LABEL_MAX = 8;

function mergeBands(
  months: readonly TimelineMonth[],
  keyFor: (monthKey: string) => string,
): TimelineScaleBand[] {
  const bands: TimelineScaleBand[] = [];
  for (const month of months) {
    const key = keyFor(month.key);
    const last = bands[bands.length - 1];
    if (last?.key === key) {
      last.widthPct = month.leftPct + month.widthPct - last.leftPct;
      continue;
    }
    bands.push({ key, leftPct: month.leftPct, widthPct: month.widthPct });
  }
  return bands;
}

function quarterKey(monthKey: string): string {
  const year = monthKey.slice(0, 4);
  const month = Number(monthKey.slice(5, 7));
  const quarter = Math.floor((month - 1) / 3) + 1;
  return `${year}-Q${quarter}`;
}

export function buildTimelineScaleOverview(
  months: readonly TimelineMonth[],
): TimelineScaleOverview {
  const years = mergeBands(months, (key) => key.slice(0, 4));
  const quarters = mergeBands(months, quarterKey);
  const grain: TimelineScaleGrain =
    months.length <= MONTH_LABEL_MAX
      ? "month"
      : quarters.length <= QUARTER_LABEL_MAX
        ? "quarter"
        : "year";
  return { grain, years, quarters };
}
