"use client";

import Link from "next/link";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { financeViewDialogFieldGridClass } from "@/components/finance/FinanceViewDialogParts";
import { ProjectBudgetHoursBar } from "@/components/projects/ProjectBudgetHoursBar";
import { ProjectTimeEntriesPanel } from "@/components/projects/ProjectTimeEntriesPanel";
import { projectHubNavLinkClass } from "@/lib/projects/project-hub-nav";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";

type Props = {
  projectId: string;
  budgetHours: number | null | undefined;
  bookedHours: number | null | undefined;
  projectName?: string;
};

function formatPlannedHours(value: number): string {
  return Number.isInteger(value) ? `${value} Std.` : `${value.toFixed(1)} Std.`;
}

function formatActualHours(value: number): string {
  return `${value.toFixed(1)} Std.`;
}

export function ProjectBudgetHoursPanel({
  projectId,
  budgetHours,
  bookedHours,
  projectName,
}: Props) {
  const t = useT();
  const booked = bookedHours ?? 0;
  const hasBudget = budgetHours != null && budgetHours > 0;
  const hasBooked = booked > 0;
  const utilization = hasBudget ? (booked / budgetHours) * 100 : null;
  const remaining =
    hasBudget && budgetHours != null ? budgetHours - booked : null;
  const timeEntriesHref = `/dashboard/projects/${projectId}/work/zeiterfassung`;

  if (!hasBudget && !hasBooked) {
    return null;
  }

  const actualHoursValue = hasBooked ? (
    <Link href={timeEntriesHref} className="ui-link tabular-nums">
      {formatActualHours(booked)}
    </Link>
  ) : (
    formatActualHours(booked)
  );

  return (
    <section className="space-y-3 rounded-lg border border-border/60 bg-muted/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{t("projects.view.budgetStats")}</h3>
        <Link href={timeEntriesHref} className={projectHubNavLinkClass}>
          {t("projects.view.timeEntries.showFullList")}
        </Link>
      </div>

      {hasBudget ? (
        <ProjectBudgetHoursBar
          budgetHours={budgetHours}
          bookedHours={booked}
          ariaLabel={projectName ?? t("projects.view.budgetStats")}
        />
      ) : null}

      <dl className={financeViewDialogFieldGridClass}>
        <div className="space-y-1.5">
          <dt className="text-xs font-medium text-muted-foreground">
            {t("projects.view.budgetPlannedHours")}
          </dt>
          <dd className="text-sm font-medium leading-relaxed tabular-nums">
            {budgetHours != null ? formatPlannedHours(budgetHours) : "—"}
          </dd>
        </div>
        <div className="space-y-1.5">
          <dt className="text-xs font-medium text-muted-foreground">
            {t("projects.view.budgetActualHours")}
          </dt>
          <dd
            className={cn(
              "text-sm font-medium leading-relaxed",
              utilization != null && utilization > 100 && "[&_a]:text-destructive",
            )}
          >
            {actualHoursValue}
          </dd>
        </div>
        {hasBudget ? (
          <div className="space-y-1.5 sm:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("projects.view.budgetUtilization")}
            </dt>
            <dd>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-medium tabular-nums">
                <span
                  className={cn(
                    utilization != null && utilization > 100 && "text-destructive",
                  )}
                >
                  {utilization != null
                    ? t("projects.view.budgetUtilizationValue", {
                        percent: Math.round(utilization),
                      })
                    : "—"}
                </span>
                {remaining != null ? (
                  <span className="text-xs font-normal text-muted-foreground">
                    {remaining >= 0
                      ? t("projects.view.budgetRemainingHours", {
                          hours: remaining.toFixed(1),
                        })
                      : t("projects.view.budgetOverHours", {
                          hours: Math.abs(remaining).toFixed(1),
                        })}
                  </span>
                ) : null}
              </div>
            </dd>
          </div>
        ) : null}
      </dl>

      <Collapsible defaultOpen={hasBooked}>
        <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background/60 px-3 py-2 text-left text-sm font-medium hover:bg-muted/40">
          <span>{t("projects.view.timeEntries.title")}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <ProjectTimeEntriesPanel
            projectId={projectId}
            variant="compact"
            showMonthFilter={false}
          />
        </CollapsibleContent>
      </Collapsible>
    </section>
  );
}
