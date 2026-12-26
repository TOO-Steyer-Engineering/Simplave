"use client";

import { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { parseYmd } from "@/lib/projects/project-timeline";
import {
  groupTasksForCalendar,
  monthGridDates,
  type CalendarMonth,
} from "@/lib/tasks/tasks-calendar";
import { shortTaskId, type TenantTask } from "@/lib/tasks/tenant-tasks-types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { taskStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import {
  APP_TABLE_SHELL_SURFACE_CLASS,
  LIST_TABLE_HEADER_BG_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

type Props = {
  tasks: TenantTask[];
  month: CalendarMonth;
  onMonthChange: (month: CalendarMonth) => void;
  onOpenTask: (id: string) => void;
};

const WEEKDAY_OFFSETS = [0, 1, 2, 3, 4, 5, 6] as const;

function shiftMonth(month: CalendarMonth, delta: number): CalendarMonth {
  const date = new Date(month.year, month.month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

function isInMonth(ymd: string, month: CalendarMonth): boolean {
  const parsed = parseYmd(ymd);
  return parsed?.getFullYear() === month.year && parsed?.getMonth() === month.month;
}

export function TasksCalendarView({ tasks, month, onMonthChange, onOpenTask }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const weeks = useMemo(() => monthGridDates(month), [month]);
  const { byDate, withoutDueDate } = useMemo(
    () => groupTasksForCalendar(tasks, month),
    [tasks, month],
  );

  const monthLabel = useMemo(() => {
    const anchor = new Date(month.year, month.month, 1);
    return new Intl.DateTimeFormat(fmt.settings.intlLocale, {
      month: "long",
      year: "numeric",
    }).format(anchor);
  }, [fmt.settings.intlLocale, month.month, month.year]);

  const weekdayLabels = useMemo(() => {
    const anchor = new Date(2024, 0, 1);
    return WEEKDAY_OFFSETS.map((offset) => {
      const day = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + offset);
      return new Intl.DateTimeFormat(fmt.settings.intlLocale, { weekday: "short" }).format(day);
    });
  }, [fmt.settings.intlLocale]);

  return (
    <div className={cn(APP_TABLE_SHELL_SURFACE_CLASS, "flex min-h-0 flex-1 flex-col overflow-hidden")}>
      <div
        className={cn(
          "flex shrink-0 items-center justify-between gap-3 border-b border-[var(--shell-border-subtle)] px-3 py-2",
          LIST_TABLE_HEADER_BG_CLASS,
        )}
      >
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => onMonthChange(shiftMonth(month, -1))}
          >
            <ChevronLeft />
          </Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
          >
            <ChevronRight />
          </Button>
        </div>
        <h2 className="min-w-0 flex-1 text-center text-sm font-semibold capitalize text-[var(--shell-text-primary)]">
          {monthLabel}
        </h2>
        <div className="w-[4.5rem]" aria-hidden />
      </div>

      <div className="grid shrink-0 grid-cols-7 border-b border-[var(--shell-border-subtle)] bg-muted/20">
        {weekdayLabels.map((label) => (
          <div
            key={label}
            className="border-r border-[var(--shell-border-subtle)] px-1 py-2 text-center text-[10px] font-medium uppercase tracking-wide text-muted-foreground last:border-r-0"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {weeks.map((week) => (
          <div
            key={week.join("-")}
            className="grid grid-cols-7 border-b border-[var(--shell-border-subtle)] last:border-b-0"
          >
            {week.map((ymd) => {
              const dayTasks = byDate.get(ymd) ?? [];
              const inMonth = isInMonth(ymd, month);
              const dayNumber = parseYmd(ymd)?.getDate() ?? "";

              return (
                <div
                  key={ymd}
                  className={cn(
                    "min-h-[5.5rem] border-r border-[var(--shell-border-subtle)] p-1 last:border-r-0",
                    inMonth ? "bg-background" : "bg-muted/15",
                  )}
                >
                  <div
                    className={cn(
                      "mb-1 text-[11px] tabular-nums",
                      inMonth ? "text-[var(--shell-text-primary)]" : "text-muted-foreground",
                    )}
                  >
                    {dayNumber}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {dayTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onOpenTask(task.id)}
                        className="flex w-full min-w-0 items-center gap-1 rounded-sm px-1 py-0.5 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                      >
                        <Badge
                          variant={taskStatusBadgeVariant(task.status)}
                          className="max-w-full shrink truncate text-[0.55rem]"
                        >
                          {task.title}
                        </Badge>
                        <span className="sr-only">{shortTaskId(task.id)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {withoutDueDate.length > 0 ? (
          <div className="border-t border-[var(--shell-border-subtle)] px-3 py-3">
            <p className="text-xs text-muted-foreground">
              {t("dashboard.tasks.calendarWithoutDue", { count: withoutDueDate.length })}
            </p>
            <ul className="mt-2 space-y-1">
              {withoutDueDate.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onOpenTask(task.id)}
                    className="truncate text-left text-sm text-[var(--shell-text-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                  >
                    {task.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
