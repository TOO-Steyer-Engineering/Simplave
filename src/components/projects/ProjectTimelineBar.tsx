"use client";

import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  resolveProjectTimeline,
  type ProjectTimelineLayout,
  type ProjectTimelineSegment,
  type ResolvedProjectTimeline,
} from "@/lib/projects/project-timeline";

import { ProjectTimelineHoverContent } from "@/components/projects/ProjectTimelineHoverContent";

type Props = {
  plannedStart: string | null | undefined;
  plannedEnd: string | null | undefined;
  actualStart?: string | null | undefined;
  actualEnd?: string | null | undefined;
  budgetHours?: number | null;
  bookedHours?: number | null;
  ariaLabel?: string;
};

const I18N = "dashboard.personnel.hrCore.projects.table.timelineHover";

/** Feste Timeline-Farben — unabhängig von Light/Dark und Marken-Theme. */
export const TIMELINE = {
  trackBorder: "border-[var(--shell-border-strong)]/45",
  trackBg: "bg-[var(--color-neutral-300)]/50",
  planBg: "bg-[var(--color-neutral-400)]/80",
  progressFill: "bg-[var(--status-ok)]/80",
  overrunFill: "bg-[var(--status-bad)]/70",
  actualStartDot: "bg-[var(--status-warn)]",
  actualEndDot: "bg-[var(--status-ok)]",
  todayMarker: "bg-[var(--status-ok)]",
  planEndLine: "bg-[var(--color-neutral-500)]/85",
  dotRing: "border-white/90",
} as const;

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function segmentLabelKey(kind: ProjectTimelineSegment["kind"]): string {
  switch (kind) {
    case "plan-before-actual-start":
      return `${I18N}.segmentPlanBeforeActualStart`;
    case "progress-on-plan":
      return `${I18N}.segmentProgressOnPlan`;
    case "overrun":
      return `${I18N}.segmentOverrun`;
    case "actual-start-marker":
      return `${I18N}.segmentActualStartMarker`;
  }
}

function formatSegmentTooltip(
  segment: ProjectTimelineSegment,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const label = t(segmentLabelKey(segment.kind));
  if (segment.kind === "actual-start-marker" && segment.signedShiftDays != null) {
    const shift =
      segment.signedShiftDays === 0
        ? t(`${I18N}.onTime`)
        : segment.signedShiftDays > 0
          ? t(`${I18N}.daysLate`, { count: segment.signedShiftDays })
          : t(`${I18N}.daysEarly`, { count: Math.abs(segment.signedShiftDays) });
    return `${label}: ${shift}`;
  }
  return `${label}: ${t(`${I18N}.days`, { count: segment.days })}`;
}

function TimelineDot({
  leftPct,
  className,
  title,
  interactive,
}: {
  leftPct: number;
  className: string;
  title: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        `absolute top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow-sm ${TIMELINE.dotRing} ${className}`,
        interactive && "pointer-events-none",
      )}
      style={{ left: `${clampPct(leftPct)}%` }}
      title={interactive ? undefined : title}
    />
  );
}

function TimelineSegmentHitArea({
  leftPct,
  widthPct,
  label,
  variant = "bar",
}: {
  leftPct: number;
  widthPct: number;
  label: string;
  variant?: "bar" | "marker";
}) {
  const isMarker = variant === "marker";

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={120}
        closeDelay={80}
        render={
          <div
            className={cn(
              "absolute z-30 cursor-default",
              isMarker
                ? "top-0 bottom-0 w-3 -translate-x-1/2"
                : "inset-y-0 min-w-[0.35rem]",
            )}
            style={
              isMarker
                ? { left: `${clampPct(leftPct)}%` }
                : { left: `${leftPct}%`, width: `${Math.max(widthPct, 0.35)}%` }
            }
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

function ProjectTimelineBarInner({
  layout,
  segments,
  interactive = false,
  segmentLabels,
}: {
  layout: ProjectTimelineLayout;
  segments: ProjectTimelineSegment[];
  interactive?: boolean;
  segmentLabels?: Map<ProjectTimelineSegment["kind"], string>;
}) {
  const {
    planLeftPct,
    planWidthPct,
    onPlanFillLeft,
    onPlanFillWidth,
    overrunFillLeft,
    overrunFillWidth,
    hasOverrun,
    endsEarlyOnPlan,
    fillLeftPct,
    fillRightPct,
    planRightPct,
    todayPct,
    showActualStartDot,
    showActualEndDot,
    showTodayMarker,
  } = layout;

  const visualClass = interactive ? "pointer-events-none" : undefined;

  const inner = (
    <>
      <div
        className={cn(`absolute inset-y-0 ${TIMELINE.planBg}`, visualClass)}
        style={{ left: `${planLeftPct}%`, width: `${planWidthPct}%` }}
      />

      {onPlanFillWidth > 0 ? (
        <div
          className={cn(
            `absolute inset-y-0 ${TIMELINE.progressFill}`,
            endsEarlyOnPlan && !hasOverrun ? "rounded-r-sm" : "",
            visualClass,
          )}
          style={{ left: `${onPlanFillLeft}%`, width: `${onPlanFillWidth}%` }}
        />
      ) : null}

      {hasOverrun ? (
        <div
          className={cn(
            `absolute inset-y-0 rounded-r-sm ${TIMELINE.overrunFill}`,
            visualClass,
          )}
          style={{ left: `${overrunFillLeft}%`, width: `${overrunFillWidth}%` }}
        />
      ) : null}

      {showActualStartDot ? (
        <TimelineDot
          leftPct={fillLeftPct}
          className={TIMELINE.actualStartDot}
          title="actual start"
          interactive={interactive}
        />
      ) : null}

      {showActualEndDot ? (
        <TimelineDot
          leftPct={fillRightPct}
          className={TIMELINE.actualEndDot}
          title="actual end"
        />
      ) : null}

      {showTodayMarker ? (
        <div
          className={cn(
            `absolute top-1 bottom-1 z-10 w-px rounded-full ${TIMELINE.todayMarker}`,
            visualClass,
          )}
          style={{ left: `${todayPct}%` }}
          title="today"
        />
      ) : null}

      <div
        className={cn(
          `absolute top-1 bottom-1 z-[5] w-px ${TIMELINE.planEndLine}`,
          visualClass,
        )}
        style={{ left: `${planRightPct}%` }}
        title="planned end"
      />

      {interactive
        ? (
          <>
            {segments
              .filter((segment) => segment.kind !== "actual-start-marker")
              .map((segment) => (
                <TimelineSegmentHitArea
                  key={segment.kind}
                  leftPct={segment.leftPct}
                  widthPct={segment.widthPct}
                  label={segmentLabels?.get(segment.kind) ?? ""}
                />
              ))}
            {showActualStartDot && segmentLabels?.get("actual-start-marker") ? (
              <TimelineSegmentHitArea
                leftPct={fillLeftPct}
                widthPct={0}
                label={segmentLabels.get("actual-start-marker")!}
                variant="marker"
              />
            ) : null}
          </>
        )
        : null}
    </>
  );

  return inner;
}

const barShellClass = (size: "sm" | "lg") =>
  cn(
    "relative w-full overflow-hidden rounded-sm border",
    TIMELINE.trackBorder,
    TIMELINE.trackBg,
    size === "lg" ? "h-7 min-h-7" : "h-5 min-w-[7rem]",
  );

function useSegmentLabels(
  segments: ProjectTimelineSegment[],
): Map<ProjectTimelineSegment["kind"], string> {
  const t = useT();
  return new Map(
    segments.map((segment) => [segment.kind, formatSegmentTooltip(segment, t)]),
  );
}

export function ProjectTimelineBarVisual({
  timeline,
  ariaLabel,
  size = "sm",
  className,
  interactive = false,
}: {
  timeline: ResolvedProjectTimeline;
  ariaLabel?: string;
  size?: "sm" | "lg";
  className?: string;
  interactive?: boolean;
}) {
  const segmentLabels = useSegmentLabels(timeline.layout.segments);

  return (
    <div
      className={cn(barShellClass(size), className)}
      role="img"
      aria-label={ariaLabel}
    >
      <ProjectTimelineBarInner
        layout={timeline.layout}
        segments={timeline.layout.segments}
        interactive={interactive}
        segmentLabels={segmentLabels}
      />
    </div>
  );
}

export function ProjectTimelineBar({
  plannedStart,
  plannedEnd,
  actualStart,
  actualEnd,
  budgetHours,
  bookedHours,
  ariaLabel,
}: Props) {
  const timeline = resolveProjectTimeline({
    plannedStart,
    plannedEnd,
    actualStart,
    actualEnd,
  });

  if (!timeline) {
    return <span className="text-xs text-muted-foreground">—</span>;
  }

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={150}
        closeDelay={80}
        render={
          <div
            className={cn(barShellClass("sm"), "cursor-default")}
            role="img"
            aria-label={ariaLabel}
          />
        }
      >
        <ProjectTimelineBarInner
          layout={timeline.layout}
          segments={timeline.layout.segments}
        />
      </HoverCardTrigger>
      <HoverCardContent
        side="top"
        align="center"
        sideOffset={6}
        className="w-72 p-3"
      >
        <ProjectTimelineHoverContent
          timeline={timeline}
          budgetHours={budgetHours}
          bookedHours={bookedHours}
        />
      </HoverCardContent>
    </HoverCard>
  );
}
