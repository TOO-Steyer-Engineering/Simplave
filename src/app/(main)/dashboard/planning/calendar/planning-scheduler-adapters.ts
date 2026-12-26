/**
 * Reine Adapter zwischen ERP-Planungsdaten und react-big-schedule.
 * Keine React-/DOM-Abhängigkeiten → unit-testbar.
 */
import { ViewType } from "react-big-schedule";
import type { EventItem, Resource } from "react-big-schedule";
import { resolvePlanningTypePalette } from "@/lib/planning/planning-type-palette";
import type { CalendarEntry, CalendarPerson, ProjectRow, SystemTypeCatalogRow } from "./planning-scheduler-types";

/** @deprecated Nutze resolvePlanningTypePalette().bg als Fallback */
export const DEFAULT_EVENT_BG = "#E5E7EB";

/** Scheduler-Event mit ERP-Metadaten (für Dialog + Move/Resize). */
export type PlanningSchedulerEvent = EventItem & {
  systemCode: string;
  systemTypeId: string | null;
  projectId: string | null;
  projectWorkLineId: string | null;
  note: string;
  costCenterId: string | null;
  plannedHours: number | null;
  /** Aufgelöste Schätzstunden pro Tag: plannedHours, sonst Typ-Default. Basis für Gesamtstunden-Summary. */
  estimatedHours: number | null;
  startDate: string;
  endDate: string;
  textColor: string;
};

function normPlannedHours(v: number | null | undefined): number | null {
  if (v == null) return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** Prüft, ob zwei Einträge zu einem durchgehenden Block zusammengeführt werden dürfen. */
export function canMergeAdjacentEntries(a: CalendarEntry, b: CalendarEntry): boolean {
  const aProj = a.project_id ?? null;
  const bProj = b.project_id ?? null;
  const aLine = a.project_work_line_id ?? null;
  const bLine = b.project_work_line_id ?? null;
  // Gleiche Baustelle/Projekt: benachbarte Tage zusammenführen (Notiz/Stunden/KST dürfen abweichen),
  // aber nicht über verschiedene Arbeitspositionen hinweg.
  if (aProj && aProj === bProj) return aLine === bLine;
  return samePlanningBlock(a, b);
}

/** Gleicher Planungsblock (strikt) — Urlaub/Krank ohne Projekt. */
export function samePlanningBlock(a: CalendarEntry, b: CalendarEntry): boolean {
  return (
    (a.system_type_id ?? null) === (b.system_type_id ?? null) &&
    (a.custom_type_id ?? null) === (b.custom_type_id ?? null) &&
    (a.project_id ?? null) === (b.project_id ?? null) &&
    (a.project_work_line_id ?? null) === (b.project_work_line_id ?? null) &&
    (a.cost_center_id ?? null) === (b.cost_center_id ?? null) &&
    normPlannedHours(a.planned_hours) === normPlannedHours(b.planned_hours) &&
    (a.note ?? "") === (b.note ?? "")
  );
}

/**
 * Fasst benachbarte Tageszeilen (Legacy) oder überlappende Range-Zeilen
 * pro Mitarbeiter zu einem durchgehenden Block zusammen — wie früher colSpan im Split-Table.
 */
export function mergeAdjacentCalendarEntries(entries: CalendarEntry[]): CalendarEntry[] {
  const byEmployee = new Map<string, CalendarEntry[]>();
  for (const e of entries) {
    if (!e.employee_id) continue;
    const list = byEmployee.get(e.employee_id) ?? [];
    list.push(e);
    byEmployee.set(e.employee_id, list);
  }

  const merged: CalendarEntry[] = [];
  for (const list of byEmployee.values()) {
    const sorted = list.slice().sort((a, b) => {
      const c = a.start_date.localeCompare(b.start_date);
      return c !== 0 ? c : a.end_date.localeCompare(b.end_date);
    });

    let i = 0;
    while (i < sorted.length) {
      let cur: CalendarEntry = { ...sorted[i] };
      let j = i + 1;
      while (j < sorted.length) {
        const next = sorted[j];
        if (!canMergeAdjacentEntries(cur, next)) break;
        // Nur exakt aneinandergrenzende Blöcke (Lücke = 0 Tage) verbinden.
        // Überlappende Einträge sind eigenständige, parallele Buchungen
        // (z. B. Baustelle ganztags + 2h Schulung) → getrennt stapeln, nicht zusammenführen.
        const dayAfterCur = addDaysIso(cur.end_date, 1);
        if (next.start_date !== dayAfterCur) break;
        cur = {
          ...cur,
          end_date: next.end_date > cur.end_date ? next.end_date : cur.end_date,
        };
        j++;
      }
      merged.push(cur);
      i = j;
    }
  }
  return merged;
}

export function buildResources(people: CalendarPerson[]): Resource[] {
  const seen = new Set<string>();
  const resources: Resource[] = [];
  for (const p of people) {
    const id = p.row_id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    resources.push({ id, name: p.display_name ?? id });
  }
  return resources;
}

export function buildEvents(
  entries: CalendarEntry[],
  systemTypesById: Map<string, SystemTypeCatalogRow>,
  projectsById: Map<string, ProjectRow>
): PlanningSchedulerEvent[] {
  const mergedEntries = mergeAdjacentCalendarEntries(entries);
  const events: PlanningSchedulerEvent[] = [];

  for (const e of mergedEntries) {
    if (!e.employee_id) continue;
    const sys = e.system_type_id ? systemTypesById.get(e.system_type_id) ?? null : null;
    const code = sys?.code ?? "";
    const label = sys?.label ?? "—";
    const proj = e.project_id ? projectsById.get(e.project_id) ?? null : null;
    const title = proj ? `${label} · ${proj.code}` : label;
    const palette = resolvePlanningTypePalette(code, sys?.color_hex);
    const plannedHours = normPlannedHours(e.planned_hours);
    const estimatedHours = plannedHours ?? normPlannedHours(sys?.default_hours);

    events.push({
      id: e.id,
      resourceId: e.employee_id,
      start: `${e.start_date} 00:00:00`,
      end: `${e.end_date} 23:59:59`,
      title,
      bgColor: palette.bg,
      textColor: palette.text,
      systemCode: code,
      systemTypeId: e.system_type_id,
      projectId: e.project_id,
      projectWorkLineId: e.project_work_line_id ?? null,
      note: e.note ?? "",
      costCenterId: e.cost_center_id ?? null,
      plannedHours,
      estimatedHours,
      startDate: e.start_date,
      endDate: e.end_date,
    });
  }

  events.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  return events;
}

/** Summiert die aufgelösten Schätzstunden einer Event-Liste (für Gesamtstunden-Summary). */
export function sumEventEstimatedHours(events: ReadonlyArray<{ estimatedHours?: number | null }>): number {
  let total = 0;
  for (const e of events) {
    const h = normPlannedHours(e.estimatedHours);
    if (h != null) total += h;
  }
  return Math.round(total * 100) / 100;
}

/** Formatiert Stunden ohne unnötige Nachkommastellen, z. B. 8 → "8 h", 7.5 → "7,5 h". Leerstring bei <= 0. */
export function formatEstimatedHours(total: number, decimalSeparator = ","): string {
  if (!Number.isFinite(total) || total <= 0) return "";
  const rounded = Math.round(total * 100) / 100;
  let str = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  if (decimalSeparator !== ".") str = str.replace(".", decimalSeparator);
  return `${str} h`;
}

export const PLANNING_VIEW_PARAMS = ["day", "week", "month", "quarter", "year"] as const;
export type PlanningViewParam = (typeof PLANNING_VIEW_PARAMS)[number];

const VIEW_BY_PARAM: Record<string, ViewType> = {
  day: ViewType.Day,
  week: ViewType.Week,
  month: ViewType.Month,
  quarter: ViewType.Quarter,
  year: ViewType.Year,
};

export function isPlanningViewParam(value: string | null | undefined): value is PlanningViewParam {
  return PLANNING_VIEW_PARAMS.includes(value as PlanningViewParam);
}

const PARAM_BY_VIEW: Record<number, string> = {
  [ViewType.Day]: "day",
  [ViewType.Week]: "week",
  [ViewType.Month]: "month",
  [ViewType.Quarter]: "quarter",
  [ViewType.Year]: "year",
};

export function viewTypeFromParam(value: string | null | undefined): ViewType {
  const key = (value ?? "").toLowerCase();
  return VIEW_BY_PARAM[key] ?? ViewType.Week;
}

export function paramFromViewType(viewType: ViewType): string {
  return PARAM_BY_VIEW[viewType] ?? "week";
}

/** "YYYY-MM-DD HH:mm:ss" oder "YYYY-MM-DD" → "YYYY-MM-DD". */
export function isoDatePart(value: string): string {
  return value.slice(0, 10);
}
