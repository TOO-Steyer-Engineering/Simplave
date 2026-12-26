"use client";

import { useT } from "@/i18n/useT";
import { financeViewDialogFieldGridClass } from "@/components/finance/FinanceViewDialogParts";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import {
  formatLocalYmd,
  type ResolvedProjectTimeline,
} from "@/lib/projects/project-timeline";

const I18N = "dashboard.personnel.hrCore.projects.table.timelineHover";

function formatShiftDays(
  shiftDays: number | null,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  if (shiftDays == null) return t(`${I18N}.notAvailable`);
  if (shiftDays === 0) return t(`${I18N}.onTime`);
  if (shiftDays > 0) return t(`${I18N}.daysLate`, { count: shiftDays });
  return t(`${I18N}.daysEarly`, { count: Math.abs(shiftDays) });
}

export function ProjectTimelineStats({
  timeline,
  showDates,
  compact,
}: {
  timeline: ResolvedProjectTimeline;
  showDates: boolean;
  compact?: boolean;
}) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const { planStart, planEnd, actStart, actEnd, metrics } = timeline;
  const {
    startShiftDays,
    endShiftDays,
    plannedDurationDays,
    actualDurationDays,
    actualDurationOngoing,
  } = metrics;

  const metricRows: { label: string; value: string }[] = [
    {
      label: t(`${I18N}.startShift`),
      value: formatShiftDays(startShiftDays, t),
    },
    {
      label: t(`${I18N}.endShift`),
      value: formatShiftDays(endShiftDays, t),
    },
    {
      label: t(`${I18N}.plannedDuration`),
      value: t(`${I18N}.days`, { count: plannedDurationDays }),
    },
    {
      label: actualDurationOngoing
        ? t(`${I18N}.actualDurationOngoing`)
        : t(`${I18N}.actualDuration`),
      value:
        actualDurationDays != null
          ? t(`${I18N}.days`, { count: actualDurationDays })
          : t(`${I18N}.notAvailable`),
    },
  ];

  const dateRows: { label: string; value: string }[] = [
    {
      label: t(`${I18N}.plannedStart`),
      value: fmt.date(formatLocalYmd(planStart)) || "—",
    },
    {
      label: t(`${I18N}.actualStart`),
      value: actStart
        ? fmt.date(formatLocalYmd(actStart)) || "—"
        : t(`${I18N}.notAvailable`),
    },
    {
      label: t(`${I18N}.plannedEnd`),
      value: fmt.date(formatLocalYmd(planEnd)) || "—",
    },
    {
      label: t(`${I18N}.actualEnd`),
      value: actEnd
        ? fmt.date(formatLocalYmd(actEnd)) || "—"
        : actualDurationOngoing
          ? t(`${I18N}.ongoing`)
          : t(`${I18N}.notAvailable`),
    },
  ];

  const metricGridClass = compact
    ? "grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs"
    : financeViewDialogFieldGridClass;

  const labelClass = compact
    ? "text-muted-foreground"
    : "text-xs font-medium text-muted-foreground";

  const valueClass = compact
    ? "tabular-nums text-left font-medium"
    : "tabular-nums text-sm font-medium leading-relaxed";

  return (
    <div className={showDates ? "space-y-2.5" : undefined}>
      {showDates ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {dateRows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="tabular-nums text-left">{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className={showDates ? "border-t border-border/60 pt-2" : undefined}>
        <dl className={metricGridClass}>
          {metricRows.map((row) => (
            <div
              key={row.label}
              className={compact ? "contents" : "space-y-1.5"}
            >
              <dt className={labelClass}>{row.label}</dt>
              <dd className={valueClass}>{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
