"use client";

import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  resolveBudgetHoursBarLayout,
  type BudgetBarSegment,
  type BudgetBarSegmentKind,
  type BudgetHoursBarLayout,
} from "@/lib/projects/project-budget-hours-bar";

const I18N = "projects.view.budgetBar";

/** Gleiche Farben wie ProjectTimelineBar — unabhängig von Theme. */
const BAR = {
  trackBorder: "border-[var(--shell-border-strong)]/45",
  trackBg: "bg-[var(--color-neutral-300)]/50",
  planBg: "bg-[var(--color-neutral-400)]/80",
  progressFill: "bg-[var(--status-ok)]/80",
  overrunFill: "bg-[var(--status-bad)]/70",
  planEndLine: "bg-[var(--color-neutral-500)]/85",
} as const;

function segmentLabelKey(kind: BudgetBarSegmentKind): string {
  switch (kind) {
    case "progress-on-plan":
      return `${I18N}.bookedOnPlan`;
    case "plan-remaining":
      return `${I18N}.remaining`;
    case "overrun":
      return `${I18N}.overrun`;
  }
}

function formatHours(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatSegmentLabel(
  segment: BudgetBarSegment,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  return `${t(segmentLabelKey(segment.kind))}: ${t(`${I18N}.hours`, { hours: formatHours(segment.hours) })}`;
}

function BudgetSegmentHitArea({
  leftPct,
  widthPct,
  label,
}: {
  leftPct: number;
  widthPct: number;
  label: string;
}) {
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={120}
        closeDelay={80}
        render={
          <div
            className="absolute inset-y-0 z-30 min-w-[0.35rem] cursor-default"
            style={{ left: `${leftPct}%`, width: `${Math.max(widthPct, 0.35)}%` }}
            aria-label={label}
          />
        }
      />
      <HoverCardContent
        side="top"
        align="center"
        sideOffset={6}
        className="w-auto px-2.5 py-1.5 text-xs"
      >
        {label}
      </HoverCardContent>
    </HoverCard>
  );
}

function BudgetHoursBarInner({
  layout,
  segmentLabels,
}: {
  layout: BudgetHoursBarLayout;
  segmentLabels: Map<BudgetBarSegmentKind, string>;
}) {
  const {
    planWidthPct,
    onPlanFillWidth,
    overrunFillLeft,
    overrunFillWidth,
    hasOverrun,
    planEndLinePct,
    segments,
  } = layout;

  return (
    <>
      <div
        className={cn(`absolute inset-y-0 ${BAR.planBg} pointer-events-none`)}
        style={{ left: "0%", width: `${planWidthPct}%` }}
      />

      {onPlanFillWidth > 0 ? (
        <div
          className={cn(
            `absolute inset-y-0 ${BAR.progressFill} pointer-events-none`,
            !hasOverrun ? "rounded-r-sm" : "",
          )}
          style={{ left: "0%", width: `${onPlanFillWidth}%` }}
        />
      ) : null}

      {hasOverrun ? (
        <div
          className={cn(
            `absolute inset-y-0 rounded-r-sm ${BAR.overrunFill} pointer-events-none`,
          )}
          style={{ left: `${overrunFillLeft}%`, width: `${overrunFillWidth}%` }}
        />
      ) : null}

      <div
        className={cn(
          `absolute top-1 bottom-1 z-[5] w-px ${BAR.planEndLine} pointer-events-none`,
        )}
        style={{ left: `${planEndLinePct}%` }}
      />

      {segments.map((segment) => (
        <BudgetSegmentHitArea
          key={segment.kind}
          leftPct={segment.leftPct}
          widthPct={segment.widthPct}
          label={segmentLabels.get(segment.kind) ?? ""}
        />
      ))}
    </>
  );
}

export function ProjectBudgetHoursBar({
  budgetHours,
  bookedHours,
  ariaLabel,
  size = "lg",
}: {
  budgetHours: number;
  bookedHours: number;
  ariaLabel?: string;
  size?: "sm" | "lg";
}) {
  const t = useT();
  const layout = resolveBudgetHoursBarLayout(budgetHours, bookedHours);

  if (!layout) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  const segmentLabels = new Map(
    layout.segments.map((segment) => [segment.kind, formatSegmentLabel(segment, t)]),
  );

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-sm border",
        BAR.trackBorder,
        BAR.trackBg,
        size === "lg" ? "h-7 min-h-7" : "h-5 min-h-5",
      )}
      role="img"
      aria-label={ariaLabel}
    >
      <BudgetHoursBarInner layout={layout} segmentLabels={segmentLabels} />
    </div>
  );
}
