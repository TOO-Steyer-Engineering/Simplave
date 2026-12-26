export type ProjectTimelineWindow = {
  startMs: number;
  endMs: number;
};

export type ProjectTimelineInput = {
  plannedStart: string | null | undefined;
  plannedEnd: string | null | undefined;
  actualStart?: string | null | undefined;
  actualEnd?: string | null | undefined;
  /**
   * Gemeinsame Kalenderachse (Portfolio-Timeline). Ohne window rechnet jedes
   * Projekt auf seinen eigenen Zeitraum — bestehendes Verhalten.
   */
  window?: ProjectTimelineWindow;
};

export type ProjectTimelineSegmentKind =
  | "plan-before-actual-start"
  | "progress-on-plan"
  | "overrun"
  | "actual-start-marker";

export type ProjectTimelineSegment = {
  kind: ProjectTimelineSegmentKind;
  leftPct: number;
  widthPct: number;
  days: number;
  /** Positiv = verspätet, negativ = früher — nur für Iststart-Marker. */
  signedShiftDays?: number;
};

export type ProjectTimelineLayout = {
  planLeftPct: number;
  planWidthPct: number;
  onPlanFillLeft: number;
  onPlanFillWidth: number;
  overrunFillLeft: number;
  overrunFillWidth: number;
  hasOverrun: boolean;
  endsEarlyOnPlan: boolean;
  fillLeftPct: number;
  fillRightPct: number;
  planRightPct: number;
  todayPct: number;
  showActualStartDot: boolean;
  showActualEndDot: boolean;
  showTodayMarker: boolean;
  segments: ProjectTimelineSegment[];
};

export type ProjectTimelineMetrics = {
  startShiftDays: number | null;
  endShiftDays: number | null;
  plannedDurationDays: number;
  actualDurationDays: number | null;
  actualDurationOngoing: boolean;
};

export type ResolvedProjectTimeline = {
  planStart: Date;
  planEnd: Date;
  actStart: Date | null;
  actEnd: Date | null;
  today: Date;
  layout: ProjectTimelineLayout;
  metrics: ProjectTimelineMetrics;
};

export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function parseYmd(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function dayDiff(from: Date, to: Date): number {
  return Math.round(
    (startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime()) / 86_400_000,
  );
}

export function inclusiveDurationDays(from: Date, to: Date): number {
  return dayDiff(from, to) + 1;
}

export function formatLocalYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function resolveProjectTimeline(
  input: ProjectTimelineInput,
): ResolvedProjectTimeline | null {
  const planStart = input.plannedStart ? parseYmd(input.plannedStart) : null;
  const planEnd = input.plannedEnd ? parseYmd(input.plannedEnd) : null;
  if (!planStart || !planEnd || planEnd.getTime() < planStart.getTime()) {
    return null;
  }

  const actStart = input.actualStart ? parseYmd(input.actualStart) : null;
  const actEnd = input.actualEnd ? parseYmd(input.actualEnd) : null;
  const today = startOfLocalDay(new Date());

  const planStartMs = planStart.getTime();
  const planEndMs = planEnd.getTime();
  const actStartMs = actStart?.getTime() ?? null;
  const actEndMs = actEnd?.getTime() ?? null;
  const todayMs = today.getTime();

  const progressEndMs = actEndMs ?? todayMs;
  const displayStartMs = input.window
    ? input.window.startMs
    : Math.min(planStartMs, actStartMs ?? planStartMs);
  const displayEndMs = input.window
    ? input.window.endMs
    : Math.max(planEndMs, progressEndMs);
  const displaySpan = displayEndMs - displayStartMs;
  if (displaySpan <= 0) return null;

  const rawPct = (msValue: number) => ((msValue - displayStartMs) / displaySpan) * 100;
  // Mit gemeinsamer Achse können Projekte aus dem Fenster ragen — dann am Rand
  // abschneiden. Ohne Fenster liegt alles per Konstruktion in [0, 100].
  const pct = input.window ? (msValue: number) => clampPct(rawPct(msValue)) : rawPct;

  const planLeftPct = pct(planStartMs);
  const planRightPct = pct(planEndMs);
  const planWidthPct = planRightPct - planLeftPct;

  const fillStartMs = actStartMs ?? planStartMs;
  const fillEndMs = progressEndMs;
  const fillLeftPct = pct(fillStartMs);
  const fillRightPct = pct(fillEndMs);

  const onPlanFillLeft = Math.max(fillLeftPct, planLeftPct);
  const onPlanFillRight = Math.min(fillRightPct, planRightPct);
  const onPlanFillWidth = Math.max(0, onPlanFillRight - onPlanFillLeft);
  const endsEarlyOnPlan = actEndMs != null && actEndMs < planEndMs;

  const overrunFillLeft = Math.max(planRightPct, fillLeftPct);
  const overrunFillWidth = Math.max(0, fillRightPct - overrunFillLeft);
  const hasOverrun = overrunFillWidth > 0.5;

  const startShiftDays = actStart ? dayDiff(planStart, actStart) : null;
  const endShiftDays = actEnd ? dayDiff(planEnd, actEnd) : null;
  const plannedDurationDays = inclusiveDurationDays(planStart, planEnd);
  const actualDurationStart = actStart;
  const actualDurationEnd = actEnd ?? (actStart ? today : null);
  const actualDurationDays =
    actualDurationStart && actualDurationEnd
      ? inclusiveDurationDays(actualDurationStart, actualDurationEnd)
      : null;
  const actualDurationOngoing = actStart != null && actEnd == null;

  const segments: ProjectTimelineSegment[] = [];

  if (actStart && actStart.getTime() > planStart.getTime()) {
    const delayWidthPct = fillLeftPct - planLeftPct;
    const delayDays = dayDiff(planStart, actStart);
    if (delayWidthPct > 0.2 && delayDays > 0) {
      segments.push({
        kind: "plan-before-actual-start",
        leftPct: planLeftPct,
        widthPct: delayWidthPct,
        days: delayDays,
      });
    }
  }

  if (onPlanFillWidth > 0.2) {
    const progressStart =
      actStart && actStart.getTime() > planStart.getTime() ? actStart : planStart;
    const progressEndDate = startOfLocalDay(new Date(Math.min(progressEndMs, planEndMs)));
    segments.push({
      kind: "progress-on-plan",
      leftPct: onPlanFillLeft,
      widthPct: onPlanFillWidth,
      days: inclusiveDurationDays(progressStart, progressEndDate),
    });
  }

  if (hasOverrun) {
    const overrunEnd = actEnd ?? today;
    segments.push({
      kind: "overrun",
      leftPct: overrunFillLeft,
      widthPct: overrunFillWidth,
      days: dayDiff(planEnd, overrunEnd),
    });
  }

  if (actStartMs != null && Math.abs(actStartMs - planStartMs) > 0 && startShiftDays != null) {
    segments.push({
      kind: "actual-start-marker",
      leftPct: fillLeftPct,
      widthPct: 0,
      days: Math.abs(startShiftDays),
      signedShiftDays: startShiftDays,
    });
  }

  return {
    planStart,
    planEnd,
    actStart,
    actEnd,
    today,
    layout: {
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
      todayPct: clampPct(pct(todayMs)),
      showActualStartDot: actStartMs != null && Math.abs(actStartMs - planStartMs) > 0,
      showActualEndDot: actEndMs != null && !hasOverrun && endsEarlyOnPlan,
      showTodayMarker:
        actEndMs == null && todayMs >= displayStartMs && todayMs <= displayEndMs,
      segments,
    },
    metrics: {
      startShiftDays,
      endShiftDays,
      plannedDurationDays,
      actualDurationDays,
      actualDurationOngoing,
    },
  };
}
