"use client";

import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import type { ResolvedProjectTimeline } from "@/lib/projects/project-timeline";
import { ProjectTimelineStats } from "@/components/projects/ProjectTimelineStats";
import { ProjectBudgetHoursBar } from "@/components/projects/ProjectBudgetHoursBar";

type Props = {
  timeline: ResolvedProjectTimeline;
  budgetHours?: number | null;
  bookedHours?: number | null;
};

function formatPlannedHours(value: number): string {
  return Number.isInteger(value) ? `${value} Std.` : `${value.toFixed(1)} Std.`;
}

function formatActualHours(value: number): string {
  return `${value.toFixed(1)} Std.`;
}

export function ProjectTimelineHoverContent({
  timeline,
  budgetHours,
  bookedHours,
}: Props) {
  const t = useT();
  const booked = bookedHours ?? 0;
  const hasBudget = budgetHours != null && budgetHours > 0;
  const showBudget = hasBudget || booked > 0;
  const utilization = hasBudget ? (booked / budgetHours) * 100 : null;

  return (
    <div className="space-y-2.5">
      <ProjectTimelineStats timeline={timeline} showDates compact />

      {showBudget ? (
        <div className="space-y-2 border-t border-border/60 pt-2.5">
          <p className="text-xs font-semibold">{t("projects.view.budgetStats")}</p>

          {hasBudget ? (
            <ProjectBudgetHoursBar
              budgetHours={budgetHours}
              bookedHours={booked}
              size="sm"
            />
          ) : null}

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <div className="contents">
              <dt className="text-muted-foreground">
                {t("projects.view.budgetPlannedHours")}
              </dt>
              <dd className="tabular-nums text-right font-medium">
                {budgetHours != null ? formatPlannedHours(budgetHours) : "—"}
              </dd>
            </div>
            <div className="contents">
              <dt className="text-muted-foreground">
                {t("projects.view.budgetActualHours")}
              </dt>
              <dd
                className={cn(
                  "tabular-nums text-right font-medium",
                  utilization != null && utilization > 100 && "text-destructive",
                )}
              >
                {formatActualHours(booked)}
              </dd>
            </div>
            {hasBudget ? (
              <div className="contents">
                <dt className="text-muted-foreground">
                  {t("projects.view.budgetUtilization")}
                </dt>
                <dd
                  className={cn(
                    "tabular-nums text-right font-medium",
                    utilization != null && utilization > 100 && "text-destructive",
                  )}
                >
                  {utilization != null
                    ? t("projects.view.budgetUtilizationValue", {
                        percent: Math.round(utilization),
                      })
                    : "—"}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}
