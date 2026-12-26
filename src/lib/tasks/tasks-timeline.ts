/**
 * Zeitschienen-Ansicht der Projektaufgaben — React-frei, damit direkt testbar.
 * Nutzt die Achsen-Logik der Projekt-Timeline (gemeinsames `window`), damit
 * Projektbalken und Aufgabenbalken exakt übereinanderliegen.
 */
import { formatLocalYmd, parseYmd } from "@/lib/projects/project-timeline";
import {
  buildPortfolioTimelineWindow,
  type PortfolioTimelineWindow,
} from "@/lib/projects/portfolio-timeline-window";
import type { TenantTaskStatusCatalogRow } from "./tenant-task-status-catalog";
import { isActiveTenantTaskStatus, type TenantTask } from "./tenant-tasks-types";

export type TaskTimelineProjectDates = {
  plannedStart: string | null;
  plannedEnd: string | null;
  actualStart: string | null;
  actualEnd: string | null;
};

export type TaskTimelineRow = {
  task: TenantTask;
  /** Balkenanfang: Beginn, sonst Fälligkeit (Ein-Tages-Balken). */
  plannedStart: string;
  plannedEnd: string;
  /** Abschlussdatum — erzeugt bei Überschreitung das Überlauf-Segment. */
  actualEnd: string | null;
};

/** Aufgabe ohne Fälligkeit hat keinen Platz auf einer Zeitachse. */
export function taskTimelineRow(
  task: TenantTask,
  catalog: readonly TenantTaskStatusCatalogRow[],
): TaskTimelineRow | null {
  if (!task.dueDate) return null;

  const start = task.startDate && task.startDate <= task.dueDate ? task.startDate : task.dueDate;
  const completedYmd = task.completedAt ? task.completedAt.slice(0, 10) : null;

  return {
    task,
    plannedStart: start,
    plannedEnd: task.dueDate,
    // Nur abgeschlossene Aufgaben haben ein Ist-Ende. Bei offenen übernimmt die
    // Timeline-Logik „heute" und zeichnet den Verzug von selbst.
    actualEnd: isActiveTenantTaskStatus(task.status, catalog) ? null : completedYmd,
  };
}

export function taskTimelineRows(
  tasks: TenantTask[],
  catalog: readonly TenantTaskStatusCatalogRow[],
): TaskTimelineRow[] {
  return tasks
    .map((task) => taskTimelineRow(task, catalog))
    .filter((row): row is TaskTimelineRow => row !== null)
    .sort((a, b) => {
      const byStart = a.plannedStart.localeCompare(b.plannedStart);
      if (byStart !== 0) return byStart;
      return a.plannedEnd.localeCompare(b.plannedEnd);
    });
}

/**
 * Gemeinsame, monatsbündige Achse über Projekt und Aufgaben — dieselbe Bauart
 * wie in der Portfolio-Timeline, damit die Monatsköpfe passen. `todayMs` wird
 * übergeben, damit die Funktion ohne Zeitbezug testbar bleibt.
 */
export function taskTimelineWindow(
  project: TaskTimelineProjectDates,
  rows: TaskTimelineRow[],
  todayMs: number,
): PortfolioTimelineWindow | null {
  const stamps: number[] = [];

  const push = (value: string | null) => {
    if (!value) return;
    const parsed = parseYmd(value);
    if (parsed) stamps.push(parsed.getTime());
  };

  push(project.plannedStart);
  push(project.plannedEnd);
  push(project.actualStart);
  push(project.actualEnd);

  for (const row of rows) {
    push(row.plannedStart);
    push(row.plannedEnd);
    push(row.actualEnd);
  }

  if (stamps.length === 0) return null;

  // Heute gehört auf die Achse, sonst fehlt der Heute-Marker bei rein
  // vergangenen oder rein künftigen Zeiträumen.
  stamps.push(todayMs);

  const monthKey = (ms: number) => formatLocalYmd(new Date(ms)).slice(0, 7);
  return buildPortfolioTimelineWindow(monthKey(Math.min(...stamps)), monthKey(Math.max(...stamps)));
}
