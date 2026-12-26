/**
 * PCCI1 — Read-only Input-Foundation für Projects Cost Forecast:
 * Kalender-/Zuweisungssignale aus `planning_entries`, Projektmitglieder-Kontext,
 * Kostenstellen-Hinweise aus FPBF1-Planzeilen (nicht aus Planning-Rows; Planning hat kein `cost_center_id`).
 *
 * PLCA1 P4: Stundenauflösung je Zeile (`planned_hours` → Typ-`default_hours` → uncovered) im Read-Model,
 * kanonisch `planning_entries.project_id` (gleiche Wahrheit wie Finance).
 *
 * PLCA1 P6: `hours_monetary_resolution` aus PCAR1 `rate_per_hour_minor` (kein Tagessatz-Mix).
 *
 * Kein Payroll, keine Zahlungsläufe, keine Forecast-Mathe.
 *
 * @see docs/projects/PCCI1_PROJECTS_COST_FORECAST_CALENDAR_COST_CENTER_INPUT_FOUNDATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { listPlanBudgetLinesForTenant } from "@/lib/finance/plan-budget-lines-service";
import type { PlanningHoursResolved } from "@/lib/planning/planning-hours-resolution";
import { resolvePlanningHoursForForecast } from "@/lib/planning/planning-hours-resolution";
import { loadProjectCostForecastAssignmentRateMappings } from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model";
import {
  buildSystemTypeMap,
  projectDefaultRow,
} from "@/lib/projects/project-cost-forecast-assignment-rate-mapping-foundation";
import {
  buildPlanningHoursMonetaryResolution,
  type PlanningHoursMonetaryResolution,
} from "@/lib/projects/project-cost-forecast-hours-monetary-resolution";

const ISO_DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDateOnly(s: string): boolean {
  if (!ISO_DATE_ONLY_RE.test(s)) return false;
  const t = Date.parse(`${s}T12:00:00.000Z`);
  return Number.isFinite(t);
}

function toIsoDateUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Alle ISO-Tage (UTC) im inklusiven Bereich [from, to]; leer wenn from > to. */
function enumerateIsoDaysInclusive(from: string, to: string): string[] {
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const end = Date.parse(`${to}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return [];
  const out: string[] = [];
  for (let t = start; t <= end; t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

/** Lexikografisches Max/Min für ISO-Datumsstrings (YYYY-MM-DD ist sortierkompatibel). */
function maxIso(a: string, b: string): string {
  return a >= b ? a : b;
}
function minIso(a: string, b: string): string {
  return a <= b ? a : b;
}

/**
 * Löst einen Planungsblock [startDate, endDate] in einzelne Tage auf, geklemmt auf
 * das Forecast-Fenster [dateFrom, dateTo]. Grundlage der tagesbasierten Forecast-Zellen.
 */
export function clampRangeToDays(
  startDate: string,
  endDate: string,
  dateFrom: string,
  dateTo: string
): string[] {
  return enumerateIsoDaysInclusive(maxIso(startDate, dateFrom), minIso(endDate, dateTo));
}

/** Drei aufeinanderfolgende Kalendermonate ab aktuellem Monatsanfang (UTC). */
export function defaultInputDateRange(): { from: string; to: string } {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const from = new Date(Date.UTC(y, m, 1));
  const to = new Date(Date.UTC(y, m + 3, 0));
  return { from: toIsoDateUtc(from), to: toIsoDateUtc(to) };
}

export function parseInputDateRange(
  fromRaw: string | null | undefined,
  toRaw: string | null | undefined
): { from: string; to: string } {
  const d = defaultInputDateRange();
  const f = fromRaw?.trim() ?? "";
  const t = toRaw?.trim() ?? "";
  const from = f && isIsoDateOnly(f) ? f : d.from;
  const to = t && isIsoDateOnly(t) ? t : d.to;
  if (from > to) return d;
  return { from, to };
}

export type PlanningAssignmentInputRow = {
  planning_entry_id: string;
  work_date: string;
  employee_id: string;
  employee_label: string;
  type_kind: "SYSTEM" | "CUSTOM" | null;
  /** Für PCAR1-Zuordnung; null wenn nicht auflösbar. */
  system_type_id: string | null;
  custom_type_id: string | null;
  planning_type_label: string | null;
  note: string | null;
  /** Rohwert aus `planning_entries.planned_hours`; null = kein Zeilen-Override. */
  planned_hours: number | null;
  /** Effektiver Typ-Default aus Tenant-Einstellungen / Custom-Typ; null wenn nicht gesetzt. */
  type_default_hours: number | null;
  /** PLCA1 P4: Auflösung für stundenbasierte Schicht (nicht PCAF2-Tageszelle). */
  hours_resolution: PlanningHoursResolved;
  /** PLCA1 P6: Monetäre Auflösung für Stunden × expliziter Stundensatz (PCAR1). */
  hours_monetary_resolution: PlanningHoursMonetaryResolution;
};

export type PlanningAssignmentInputRowBase = Omit<PlanningAssignmentInputRow, "hours_monetary_resolution">;

/** Aggregierte Stunden-Coverage für UI / P4-Schicht (keine UI-Heuristik). */
export type PlanningHoursForecastSummary = {
  total_assignment_cells: number;
  resolved_cell_count: number;
  uncovered_cell_count: number;
  total_resolved_hours: number;
  resolved_from_planned_hours_count: number;
  resolved_from_type_default_hours_count: number;
};

export type CostCenterPlanContextRow = {
  cost_center_id: string;
  label: string | null;
};

export type ProjectMemberInputRow = {
  employee_id: string;
  employee_label: string;
  member_role: string | null;
};

export type ProjectCostForecastInputContext = {
  date_from: string;
  date_to: string;
  planning_assignments: PlanningAssignmentInputRow[];
  planning_entry_count: number;
  distinct_day_count: number;
  distinct_employee_assignee_count: number;
  project_members: ProjectMemberInputRow[];
  cost_centers_from_plan_lines: CostCenterPlanContextRow[];
  /** Kostenstellen kommen nur aus FPBF1-Zeilen zum gewählten Szenario — nicht aus Kalender-Rows. */
  cost_center_context_mode: "from_fpbf_plan_lines" | "no_scenario";
  /** PLCA1 P4: aus `hours_resolution` je Zuweisung abgeleitet. */
  planning_hours_forecast_summary: PlanningHoursForecastSummary;
  load_error: string | null;
};

function toFiniteHours(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function employeeLabelFromRow(r: {
  first_name: string | null;
  last_name: string | null;
}): string {
  const a = [r.first_name, r.last_name]
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter((x) => x.length > 0);
  return a.length > 0 ? a.join(" ") : "—";
}

export async function loadProjectCostForecastInputContext(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  opts: {
    dateFrom: string;
    dateTo: string;
    planScenarioId: string | null;
    /** Währung für Abgleich der PCAR1-Mappings mit Stundensatz (wie PCAF2-Primärwährung). */
    primaryCurrencyForHoursMonetary?: string;
  }
): Promise<ProjectCostForecastInputContext> {
  const { dateFrom, dateTo, planScenarioId, primaryCurrencyForHoursMonetary } = opts;

  let load_error: string | null = null;

  const [peRes, pmRes] = await Promise.all([
    supabase
      .from("planning_entries")
      .select("id, start_date, end_date, employee_id, type_kind, system_type_id, custom_type_id, note, planned_hours")
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      // Range-Overlap mit [dateFrom, dateTo]: start_date <= dateTo AND end_date >= dateFrom
      .lte("start_date", dateTo)
      .gte("end_date", dateFrom)
      .order("start_date", { ascending: true })
      .order("employee_id", { ascending: true }),
    supabase
      .from("project_members")
      .select("employee_id, member_role")
      .eq("tenant_id", tenantId)
      .eq("project_id", projectId)
      .order("created_at", { ascending: true }),
  ]);

  if (peRes.error) {
    load_error = peRes.error.message;
  }
  if (pmRes.error && load_error == null) {
    load_error = pmRes.error.message;
  }

  const rawEntries = (peRes.data ?? []) as {
    id: string;
    start_date: string;
    end_date: string;
    employee_id: string;
    type_kind: string | null;
    system_type_id: string | null;
    custom_type_id: string | null;
    note: string | null;
    planned_hours: unknown;
  }[];

  const sysIds = [...new Set(rawEntries.map((e) => e.system_type_id).filter((x): x is string => x != null))];
  const custIds = [...new Set(rawEntries.map((e) => e.custom_type_id).filter((x): x is string => x != null))];
  const pmRows = (pmRes.data ?? []) as { employee_id: string; member_role: string | null }[];
  const empIdsFromMembers = pmRows.map((r) => r.employee_id);
  const empIds = [...new Set([...rawEntries.map((e) => e.employee_id), ...empIdsFromMembers])];

  const [sysRes, custRes, empOnlyRes, tenantSysDefaultsRes] = await Promise.all([
    sysIds.length > 0
      ? supabase.from("system_planning_types").select("id, code, label_default").in("id", sysIds)
      : Promise.resolve({ data: [] as { id: string; code: string; label_default: string | null }[], error: null }),
    custIds.length > 0
      ? supabase
          .from("tenant_custom_planning_types")
          .select("id, code, label, default_hours")
          .eq("tenant_id", tenantId)
          .in("id", custIds)
      : Promise.resolve({
          data: [] as { id: string; code: string | null; label: string | null; default_hours: unknown }[],
          error: null,
        }),
    empIds.length > 0
      ? supabase.from("employees").select("id, first_name, last_name").eq("tenant_id", tenantId).in("id", empIds)
      : Promise.resolve({ data: [] as { id: string; first_name: string | null; last_name: string | null }[], error: null }),
    sysIds.length > 0
      ? supabase
          .from("tenant_planning_type_settings")
          .select("system_type_id, default_hours")
          .eq("tenant_id", tenantId)
          .in("system_type_id", sysIds)
      : Promise.resolve({ data: [] as { system_type_id: string; default_hours: unknown }[], error: null }),
  ]);

  if (sysRes.error && load_error == null) load_error = sysRes.error.message;
  if (custRes.error && load_error == null) load_error = custRes.error.message;
  if (empOnlyRes.error && load_error == null) load_error = empOnlyRes.error.message;
  if (tenantSysDefaultsRes.error && load_error == null) load_error = tenantSysDefaultsRes.error.message;

  const sysMap = new Map((sysRes.data ?? []).map((r) => [r.id, r]));
  const custMap = new Map((custRes.data ?? []).map((r) => [r.id, r]));
  const empMap = new Map((empOnlyRes.data ?? []).map((r) => [r.id, r]));
  const tenantSysDefaultHours = new Map<string, number | null>();
  for (const row of tenantSysDefaultsRes.data ?? []) {
    tenantSysDefaultHours.set(row.system_type_id, toFiniteHours(row.default_hours));
  }

  function resolveTypeLabel(e: (typeof rawEntries)[0]): string | null {
    if (e.type_kind === "SYSTEM" && e.system_type_id) {
      const s = sysMap.get(e.system_type_id);
      if (!s) return null;
      const lab = s.label_default?.trim();
      return lab || s.code || null;
    }
    if (e.type_kind === "CUSTOM" && e.custom_type_id) {
      const c = custMap.get(e.custom_type_id);
      if (!c) return null;
      const lab = c.label?.trim();
      return lab || c.code || null;
    }
    return null;
  }

  function resolveTypeDefaultHours(e: (typeof rawEntries)[0]): number | null {
    if (e.type_kind === "SYSTEM" && e.system_type_id) {
      return tenantSysDefaultHours.get(e.system_type_id) ?? null;
    }
    if (e.type_kind === "CUSTOM" && e.custom_type_id) {
      const c = custMap.get(e.custom_type_id);
      if (!c) return null;
      return toFiniteHours((c as { default_hours?: unknown }).default_hours);
    }
    return null;
  }

  const daySet = new Set<string>();
  const assigneeSet = new Set<string>();
  const planning_assignments: PlanningAssignmentInputRowBase[] = [];

  for (const e of rawEntries) {
    assigneeSet.add(e.employee_id);
    const emp = empMap.get(e.employee_id);
    const typeKindNorm: "SYSTEM" | "CUSTOM" | null =
      e.type_kind === "SYSTEM" || e.type_kind === "CUSTOM" ? e.type_kind : null;

    const planned_hours = toFiniteHours(e.planned_hours);
    const type_default_hours = resolveTypeDefaultHours(e);
    const hours_resolution = resolvePlanningHoursForForecast({
      plannedHours: planned_hours,
      typeDefaultHours: type_default_hours,
    });

    // Mehrtägigen Block in Tageszellen auflösen (auf [dateFrom, dateTo] geklemmt).
    const employee_label = emp ? employeeLabelFromRow(emp) : "—";
    const planning_type_label = resolveTypeLabel(e);
    for (const day of clampRangeToDays(e.start_date, e.end_date, dateFrom, dateTo)) {
      daySet.add(day);
      planning_assignments.push({
        planning_entry_id: e.id,
        work_date: day,
        employee_id: e.employee_id,
        employee_label,
        type_kind: typeKindNorm,
        system_type_id: e.system_type_id,
        custom_type_id: e.custom_type_id,
        planning_type_label,
        note: e.note,
        planned_hours,
        type_default_hours,
        hours_resolution,
      });
    }
  }

  let resolved_cell_count = 0;
  let uncovered_cell_count = 0;
  let total_resolved_hours = 0;
  let resolved_from_planned_hours_count = 0;
  let resolved_from_type_default_hours_count = 0;
  for (const row of planning_assignments) {
    const hr = row.hours_resolution;
    if (hr.kind === "uncovered") {
      uncovered_cell_count += 1;
      continue;
    }
    resolved_cell_count += 1;
    total_resolved_hours += hr.hours;
    if (hr.source === "planned_hours") {
      resolved_from_planned_hours_count += 1;
    } else {
      resolved_from_type_default_hours_count += 1;
    }
  }
  const planning_hours_forecast_summary: PlanningHoursForecastSummary = {
    total_assignment_cells: planning_assignments.length,
    resolved_cell_count,
    uncovered_cell_count,
    total_resolved_hours,
    resolved_from_planned_hours_count,
    resolved_from_type_default_hours_count,
  };

  const rateMappingsRes = await loadProjectCostForecastAssignmentRateMappings(supabase, tenantId, projectId);
  if (rateMappingsRes.load_error != null && load_error == null) {
    load_error = rateMappingsRes.load_error;
  }
  const primaryCur = (primaryCurrencyForHoursMonetary ?? "EUR").trim().toUpperCase();
  const systemMap = buildSystemTypeMap(rateMappingsRes.rows);
  const defaultMappingRow = projectDefaultRow(rateMappingsRes.rows);
  const planning_assignments_with_monetary: PlanningAssignmentInputRow[] = planning_assignments.map((row) => ({
    ...row,
    hours_monetary_resolution: buildPlanningHoursMonetaryResolution(row, primaryCur, systemMap, defaultMappingRow),
  }));

  const project_members: ProjectMemberInputRow[] = pmRows.map((o) => {
    const em = empMap.get(o.employee_id);
    return {
      employee_id: o.employee_id,
      employee_label: em ? employeeLabelFromRow(em) : "—",
      member_role: o.member_role,
    };
  });

  let cost_centers_from_plan_lines: CostCenterPlanContextRow[] = [];
  let cost_center_context_mode: "from_fpbf_plan_lines" | "no_scenario" = "no_scenario";

  if (planScenarioId != null) {
    cost_center_context_mode = "from_fpbf_plan_lines";
    try {
      const lines = await listPlanBudgetLinesForTenant(supabase, tenantId, {
        scenarioId: planScenarioId,
        projectId,
      });
      const byCc = new Map<string, string | null>();
      for (const line of lines) {
        if (line.cost_center_id != null) {
          if (!byCc.has(line.cost_center_id)) {
            byCc.set(line.cost_center_id, line.cost_center_label);
          }
        }
      }
      cost_centers_from_plan_lines = [...byCc.entries()].map(([cost_center_id, label]) => ({
        cost_center_id,
        label,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (load_error == null) load_error = msg;
      cost_centers_from_plan_lines = [];
    }
  }

  return {
    date_from: dateFrom,
    date_to: dateTo,
    planning_assignments: planning_assignments_with_monetary,
    planning_entry_count: planning_assignments_with_monetary.length,
    distinct_day_count: daySet.size,
    distinct_employee_assignee_count: assigneeSet.size,
    project_members,
    cost_centers_from_plan_lines,
    cost_center_context_mode,
    planning_hours_forecast_summary,
    load_error,
  };
}
