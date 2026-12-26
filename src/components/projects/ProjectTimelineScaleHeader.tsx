"use client";

import { useMemo } from "react";
import type { TimelineMonth } from "@/lib/projects/portfolio-timeline-window";
import { buildTimelineScaleOverview } from "@/lib/projects/timeline-scale-overview";
import { useLocale } from "@/i18n/useT";
import { LIST_TABLE_HEAD_CLASS } from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

function BandLabel({
  leftPct,
  widthPct,
  children,
  className,
}: {
  leftPct: number;
  widthPct: number;
  children: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        LIST_TABLE_HEAD_CLASS,
        "absolute top-0 flex h-full items-center justify-center border-l border-border/60 px-1",
        className,
      )}
      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
    >
      <span className="truncate">{children}</span>
    </div>
  );
}

export function ProjectTimelineScaleHeader({ months }: { months: TimelineMonth[] }) {
  const locale = useLocale();
  const overview = useMemo(() => buildTimelineScaleOverview(months), [months]);
  const monthFormat = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: "short" }),
    [locale],
  );
  const labelForMonth = (key: string) => {
    const [year, month] = key.split("-").map(Number);
    return monthFormat.format(new Date(year, month - 1, 1));
  };

  const ticks = months.map((month) => (
    <div
      key={`tick-${month.key}`}
      aria-hidden
      className="pointer-events-none absolute top-0 h-full border-l border-border/40"
      style={{ left: `${month.leftPct}%` }}
    />
  ));

  if (overview.grain === "month") {
    return (
      <div className="relative h-10">
        {ticks}
        {months.map((month) => (
          <BandLabel key={month.key} leftPct={month.leftPct} widthPct={month.widthPct}>
            {labelForMonth(month.key)}
          </BandLabel>
        ))}
      </div>
    );
  }

  return (
    <div className="relative h-11">
      {ticks}
      <div className="relative h-5">
        {overview.years.map((band) => (
          <BandLabel
            key={band.key}
            leftPct={band.leftPct}
            widthPct={band.widthPct}
            className="text-[11px] font-semibold"
          >
            {band.key}
          </BandLabel>
        ))}
      </div>
      {overview.grain === "quarter" ? (
        <div className="relative h-6">
          {overview.quarters.map((band) => (
            <BandLabel
              key={band.key}
              leftPct={band.leftPct}
              widthPct={band.widthPct}
              className="text-[11px] font-normal text-muted-foreground"
            >
              {`Q${band.key.slice(-1)}`}
            </BandLabel>
          ))}
        </div>
      ) : null}
    </div>
  );
}
