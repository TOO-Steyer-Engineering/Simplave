import {
  dayDiff,
  formatLocalYmd,
  parseYmd,
  type ProjectTimelineWindow,
} from "@/lib/projects/project-timeline";

export type DragMode = "move" | "start" | "end";

const DRAG_MODES: readonly DragMode[] = ["move", "start", "end"];

/**
 * Schutz gegen `event.active.id.split(":")[0]` — ohne diese Prüfung würde ein
 * unerwarteter Wert in `applyDragToPlanDates` still wie "move" behandelt
 * (beide Ternaries fallen sonst auf den Verschiebe-Zweig zurück).
 */
export function isDragMode(value: string): value is DragMode {
  return (DRAG_MODES as readonly string[]).includes(value);
}

export type TimelineMonth = {
  /** "YYYY-MM" */
  key: string;
  leftPct: number;
  widthPct: number;
};

export type PortfolioTimelineWindow = ProjectTimelineWindow & {
  /** Abstand in Tagen zwischen erstem und letztem Tag des Fensters. */
  totalDays: number;
  months: TimelineMonth[];
};

const MONTH_KEY = /^(\d{4})-(\d{2})$/;

function parseMonthKey(key: string): { year: number; month: number } | null {
  const match = MONTH_KEY.exec(key.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function buildPortfolioTimelineWindow(
  fromMonth: string,
  toMonth: string,
): PortfolioTimelineWindow | null {
  const from = parseMonthKey(fromMonth);
  const to = parseMonthKey(toMonth);
  if (!from || !to) return null;

  const start = new Date(from.year, from.month - 1, 1);
  // Tag 0 des Folgemonats = letzter Tag des Endmonats
  const end = new Date(to.year, to.month, 0);
  if (end.getTime() < start.getTime()) return null;

  const totalDays = dayDiff(start, end);
  if (totalDays <= 0) return null;

  const months: TimelineMonth[] = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor.getTime() <= end.getTime()) {
    const monthStart = cursor;
    const nextMonthStart = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    const leftPct = (dayDiff(start, monthStart) / totalDays) * 100;
    const rightPct = (dayDiff(start, nextMonthStart) / totalDays) * 100;
    months.push({
      key: `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, "0")}`,
      leftPct,
      widthPct: Math.min(100, rightPct) - leftPct,
    });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }

  // Letzter Monat schließt bündig an 100 % an; sein Folgemonat liegt außerhalb des Fensters.
  const last = months[months.length - 1];
  last.widthPct = 100 - last.leftPct;

  return { startMs: start.getTime(), endMs: end.getTime(), totalDays, months };
}

export function pxDeltaToDays(
  deltaPx: number,
  trackWidthPx: number,
  totalDays: number,
): number {
  if (trackWidthPx <= 0 || totalDays <= 0) return 0;
  return Math.round((deltaPx / trackWidthPx) * totalDays);
}

export function shiftYmd(value: string, days: number): string | null {
  const parsed = parseYmd(value);
  if (!parsed) return null;
  // Über den Date-Konstruktor rechnen, nicht über Millisekunden — sonst
  // verschiebt die Sommerzeit-Umstellung das Ergebnis um einen Tag.
  return formatLocalYmd(
    new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate() + days),
  );
}

/**
 * Neue Plantermine nach einem Zug. Gibt null zurück, wenn sich nichts ändert
 * oder das Ergebnis ungültig wäre (Ende vor Start).
 */
export function applyDragToPlanDates(
  mode: DragMode,
  plannedStart: string,
  plannedEnd: string,
  days: number,
): { start: string; end: string } | null {
  if (days === 0) return null;

  const start = mode === "end" ? plannedStart : shiftYmd(plannedStart, days);
  const end = mode === "start" ? plannedEnd : shiftYmd(plannedEnd, days);
  if (!start || !end) return null;

  const parsedStart = parseYmd(start);
  const parsedEnd = parseYmd(end);
  if (!parsedStart || !parsedEnd) return null;
  // Mindestdauer ein Tag — der Balken darf nicht in sich zusammenfallen.
  if (parsedEnd.getTime() < parsedStart.getTime()) return null;

  return { start, end };
}
