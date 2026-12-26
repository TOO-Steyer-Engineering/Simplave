/**
 * Monatskalender für Aufgaben — React-frei, damit direkt testbar.
 */
import { formatLocalYmd, parseYmd } from "@/lib/projects/project-timeline";
import type { TenantTask } from "./tenant-tasks-types";

export type CalendarMonth = { year: number; month: number };

export function monthGridDates(month: CalendarMonth): string[][] {
  const first = new Date(month.year, month.month, 1);
  const last = new Date(month.year, month.month + 1, 0);
  const mondayOffset = first.getDay() === 0 ? 6 : first.getDay() - 1;
  const start = new Date(month.year, month.month, 1 - mondayOffset);

  const weeks: string[][] = [];
  let cursor = start;

  while (true) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(formatLocalYmd(cursor));
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
    }
    weeks.push(week);
    const sunday = parseYmd(week[6]!);
    if (sunday && sunday.getTime() >= last.getTime()) break;
  }

  return weeks;
}

export function groupTasksForCalendar(
  tasks: TenantTask[],
  month: CalendarMonth,
): { byDate: Map<string, TenantTask[]>; withoutDueDate: TenantTask[] } {
  const byDate = new Map<string, TenantTask[]>();
  const withoutDueDate: TenantTask[] = [];

  for (const task of tasks) {
    if (!task.dueDate) {
      withoutDueDate.push(task);
      continue;
    }

    const parsed = parseYmd(task.dueDate);
    if (!parsed || parsed.getFullYear() !== month.year || parsed.getMonth() !== month.month) {
      continue;
    }

    const key = formatLocalYmd(parsed);
    const bucket = byDate.get(key) ?? [];
    bucket.push(task);
    byDate.set(key, bucket);
  }

  return { byDate, withoutDueDate };
}
