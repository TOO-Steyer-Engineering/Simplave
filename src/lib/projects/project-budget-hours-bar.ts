export type BudgetBarSegmentKind = "progress-on-plan" | "plan-remaining" | "overrun";

export type BudgetBarSegment = {
  kind: BudgetBarSegmentKind;
  leftPct: number;
  widthPct: number;
  hours: number;
};

export type BudgetHoursBarLayout = {
  planWidthPct: number;
  onPlanFillWidth: number;
  overrunFillLeft: number;
  overrunFillWidth: number;
  hasOverrun: boolean;
  planEndLinePct: number;
  segments: BudgetBarSegment[];
};

export function resolveBudgetHoursBarLayout(
  budgetHours: number,
  bookedHours: number,
): BudgetHoursBarLayout | null {
  if (budgetHours <= 0) return null;

  const booked = Math.max(0, bookedHours);
  const displayEnd = Math.max(budgetHours, booked);
  if (displayEnd <= 0) return null;

  const pct = (value: number) => (value / displayEnd) * 100;
  const planWidthPct = pct(budgetHours);
  const bookedOnPlan = Math.min(booked, budgetHours);
  const onPlanFillWidth = pct(bookedOnPlan);
  const hasOverrun = booked > budgetHours;
  const overrunFillLeft = planWidthPct;
  const overrunFillWidth = hasOverrun ? pct(booked - budgetHours) : 0;

  const segments: BudgetBarSegment[] = [];

  if (bookedOnPlan > 0 && onPlanFillWidth > 0.2) {
    segments.push({
      kind: "progress-on-plan",
      leftPct: 0,
      widthPct: onPlanFillWidth,
      hours: bookedOnPlan,
    });
  }

  const remainingOnPlan = budgetHours - bookedOnPlan;
  const remainingWidthPct = planWidthPct - onPlanFillWidth;
  if (remainingOnPlan > 0 && remainingWidthPct > 0.2) {
    segments.push({
      kind: "plan-remaining",
      leftPct: onPlanFillWidth,
      widthPct: remainingWidthPct,
      hours: remainingOnPlan,
    });
  }

  if (hasOverrun && overrunFillWidth > 0.2) {
    segments.push({
      kind: "overrun",
      leftPct: overrunFillLeft,
      widthPct: overrunFillWidth,
      hours: booked - budgetHours,
    });
  }

  if (booked === 0 && planWidthPct > 0.2) {
    segments.push({
      kind: "plan-remaining",
      leftPct: 0,
      widthPct: planWidthPct,
      hours: budgetHours,
    });
  }

  return {
    planWidthPct,
    onPlanFillWidth,
    overrunFillLeft,
    overrunFillWidth,
    hasOverrun,
    planEndLinePct: planWidthPct,
    segments,
  };
}
