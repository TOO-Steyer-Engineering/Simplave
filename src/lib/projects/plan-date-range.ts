import { parseYmd } from "@/lib/projects/project-timeline";

/** Fehlerschlüssel von `validatePlanDateRange`. */
export type PlanDateRangeError = "INVALID_DATE" | "END_BEFORE_START";

/**
 * Reihenfolge-Prüfung der Plantermine (Ende ≥ Start) — dieselbe Regel wie die
 * Check-Constraint `projects_plan_dates_order_chk` in der Datenbank.
 *
 * Ohne Datenbank prüfbar — deshalb getrennt von der Server-Action. Muss auch
 * außerhalb von actions.ts liegen: eine "use server"-Datei darf laut
 * Next.js-Compiler nur async Funktionen exportieren, diese hier ist bewusst
 * synchron.
 *
 * Liegt seit dem Abschluss-Review (I2) in `src/lib/projects/` statt im
 * `_lib`-Ordner der Portfolio-Timeline: `ProjectFormDialog` und
 * `ProjectCreateDialog` prüfen jetzt ebenfalls damit vor. Ein Ordner unterhalb
 * einer einzelnen Route ist die falsche Heimat für Logik, die zwei Routen und
 * zwei gemeinsam genutzte Komponenten teilen — `src/lib/projects/` ist der
 * etablierte Ort dafür (dort liegen bereits `project-timeline.ts`, auf dem
 * diese Funktion aufbaut, und `portfolio-timeline-window.ts`).
 */
export function validatePlanDateRange(
  start: string,
  end: string,
): PlanDateRangeError | null {
  const parsedStart = parseYmd(start);
  const parsedEnd = parseYmd(end);
  if (!parsedStart || !parsedEnd) return "INVALID_DATE";
  if (parsedEnd.getTime() < parsedStart.getTime()) return "END_BEFORE_START";
  return null;
}
