/**
 * Detail-Gantt für den Projekt-Meilensteine-Tab — React-frei, damit direkt
 * testbar. Erweitert die Aufgaben-Timeline-Achse um Meilenstein-Fälligkeiten.
 */
import { formatLocalYmd, parseYmd } from "@/lib/projects/project-timeline";
import {
  buildPortfolioTimelineWindow,
  type PortfolioTimelineWindow,
} from "@/lib/projects/portfolio-timeline-window";
import type {
  TaskTimelineProjectDates,
  TaskTimelineRow,
} from "@/lib/tasks/tasks-timeline";

export type ProjectDetailGanttMilestone = {
  dueDate: string;
};

/**
 * Gemeinsame, monatsbündige Achse über Projekt, Meilensteine und Aufgaben.
 * `todayMs` wird übergeben, damit die Funktion ohne Zeitbezug testbar bleibt.
 */
export function projectDetailGanttWindow(
  project: TaskTimelineProjectDates,
  milestones: readonly ProjectDetailGanttMilestone[],
  rows: readonly TaskTimelineRow[],
  todayMs: number,
): PortfolioTimelineWindow | null {
  const stamps: number[] = [];

  const push = (value: string | null | undefined) => {
    if (!value) return;
    const parsed = parseYmd(value);
    if (parsed) stamps.push(parsed.getTime());
  };

  push(project.plannedStart);
  push(project.plannedEnd);
  push(project.actualStart);
  push(project.actualEnd);

  for (const milestone of milestones) {
    push(milestone.dueDate);
  }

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
