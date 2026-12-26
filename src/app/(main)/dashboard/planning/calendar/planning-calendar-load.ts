import { redirect } from "next/navigation";
import { getServerTranslator } from "@/i18n/server";
import { listCostCenters } from "@/lib/cost-centers/list-cost-centers";
import { formatCostCenterOptionLabel } from "@/lib/cost-centers/types";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { hasAnyNormalizedRole } from "@/lib/server/main-access";
import {
  filterPlanningEntriesForProjectScope,
  filterPlanningPeopleForProjectScope,
  isPlanningProjectUuid,
  resolvePlanningSelectedProject,
  toPlanningRpcProjectId,
} from "./planning-calendar-selection";
import type {
  CalendarEntry,
  CalendarPerson,
  CostCenterRow,
  PlanningWorkLine,
  ProjectRow,
  SystemTypeCatalogRow,
} from "./planning-scheduler-types";

const V_ALL = "__ALL__";
const V_NONE = "__NONE__";
const DEFAULT_BACK_MONTHS = 2;
const DEFAULT_FORWARD_MONTHS = 12;
const ANCHOR_OFFSET_DAYS = 14;

type FilterMode = "ALL" | "TYPE" | "PROJECT";
export type SearchParams = Record<string, string | string[] | undefined>;

/** Rollen, die den Gesamtkalender (alle Mitarbeiter) sehen dürfen. Alle anderen: nur eigener Kalender. */
const OVERALL_CALENDAR_ROLES = [
  "admin",
  "gf",
  "it_admin",
  "it/admin",
  "office",
  "project_lead",
  "site_manager",
] as const;

export function canSeeOverallCalendar(roles: readonly string[]): boolean {
  return hasAnyNormalizedRole([...roles], OVERALL_CALENDAR_ROLES);
}

function getSP(sp: SearchParams, key: string): string {
  const v = sp[key];
  return typeof v === "string" ? String(v) : "";
}

type CalendarPayload = {
  project: ProjectRow | null;
  people: CalendarPerson[];
  entries: CalendarEntry[];
};

function isRecord(x: unknown): x is { [key: string]: unknown } {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
function asString(x: unknown): string {
  return typeof x === "string" ? x : x == null ? "" : String(x);
}
function asStringOrNull(x: unknown): string | null {
  const v = asString(x).trim();
  return v ? v : null;
}
function pad2(n: number) {
  return String(n).padStart(2, "0");
}
function toISODateUTC(d: Date) {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}
function isISODate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}
function parseISODateUTC(s: string) {
  if (!isISODate(s)) return null;
  const [y, m, d] = s.split("-").map((x) => Number(x));
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}
function addDaysUTC(d: Date, days: number) {
  return new Date(d.getTime() + days * 86400000);
}
function addMonthsUTC(d: Date, months: number) {
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(y, m + months, 1));
  const ty = target.getUTCFullYear();
  const tm = target.getUTCMonth();
  const lastDay = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  const dd = Math.min(day, lastDay);
  return new Date(Date.UTC(ty, tm, dd));
}
function startOfMonthUTC(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
function endOfMonthUTC(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
}

export type PlanningCalendarData = {
  locale: string;
  messages: Record<string, unknown>;
  selectedProjectId: string;
  /** Kein zugängliches Projekt — Kalender trotzdem anzeigen, Hinweis-Banner in der UI. */
  hasNoProject: boolean;
  initialView: string;
  initialDate: string;
  people: CalendarPerson[];
  entries: CalendarEntry[];
  workLines: PlanningWorkLine[];
  systemTypes: SystemTypeCatalogRow[];
  projects: ProjectRow[];
  costCenters: CostCenterRow[];
  /** Standard-Kostenstelle ("Allgemein") für Einträge ohne Projekt (z. B. Abwesenheit). */
  defaultCostCenterId: string | null;
  showDepartment: boolean;
  showCompany: boolean;
  showPosition: boolean;
  roles: string[];
  currentEmployeeId: string | null;
  canSeeOverallCalendar: boolean;
};

type Translator = (key: string, vars?: Record<string, string | number>) => string;

export type PlanningCalendarLoadResult =
  | { kind: "ok"; locale: string; messages: Record<string, unknown>; t: Translator; data: PlanningCalendarData }
  | { kind: "error"; locale: string; messages: Record<string, unknown>; t: Translator; payload: unknown };

/**
 * Lädt alle Daten für den Planungskalender (Projekte, Systemtypen, Personen, Einträge).
 * Gemeinsame Basis für den Gesamtkalender und die Personen-Detailroute.
 */
export async function loadPlanningCalendarData(sp: SearchParams): Promise<PlanningCalendarLoadResult> {
  const { supabase, user, tenantId: currentTenantId, roles } = await requireRequestAccessContext("/auth");
  if (!currentTenantId) redirect("/setup");

  const tenantId = currentTenantId;
  const userIdForScope = user.id;
  const { t, locale, messages } = await getServerTranslator(tenantId);

  const meEmpRes = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userIdForScope)
    .maybeSingle();
  const currentEmployeeId = meEmpRes?.data?.id ? String(meEmpRes.data.id) : null;
  const rolesList = roles.map((role) => String(role));
  const overallCalendarAllowed = canSeeOverallCalendar(rolesList);

  const [projRes, sysRpc, tsetRes, costCenterRows] = await Promise.all([
    supabase
      .from("projects")
      .select("id, code, name")
      .eq("tenant_id", tenantId)
      .order("is_default", { ascending: false })
      .order("code", { ascending: true }),
    supabase.rpc("planning_system_type_catalog"),
    supabase
      .from("tenant_planning_type_settings")
      .select("system_type_id,is_enabled,is_favorite,label_override,sort_order_override,color_hex,default_hours")
      .eq("tenant_id", tenantId),
    listCostCenters(supabase, { locale, activeOnly: true }),
  ]);

  const projRows = (projRes.data ?? []) as ProjectRow[];
  const isProjectScoped = rolesList.includes("project_lead") || rolesList.includes("site_manager");
  let projRowsForUI: ProjectRow[] = projRows;
  let projectEditIds: string[] = [];
  if (isProjectScoped) {
    const empId = currentEmployeeId ?? "";
    if (empId) {
      const pmRes = await supabase
        .from("project_members")
        .select("project:projects(id,code,name)")
        .eq("employee_id", empId);
      type PMRow = { project?: unknown | null };
      const rows: PMRow[] = (pmRes?.data ?? []) as PMRow[];
      const allowed: ProjectRow[] = rows
        .map((r) => {
          const proj = r?.project ?? null;
          if (!isRecord(proj)) return null;
          const id = asString(proj["id"]).trim();
          if (!id) return null;
          const code = asStringOrNull(proj["code"]) ?? "";
          const name = asStringOrNull(proj["name"]) ?? "";
          return { id, code, name };
        })
        .filter((p): p is ProjectRow => Boolean(p))
        .sort((a, b) => (a.code || "").localeCompare(b.code || ""));
      if (allowed.length) {
        projRowsForUI = allowed;
        projectEditIds = allowed.map((p) => p.id);
      }
    }
  }

  const projectIdParamRaw = getSP(sp, "projectId");
  const accessibleProjectIds = isProjectScoped && projectEditIds.length
    ? projectEditIds
    : projRowsForUI.map((p) => p.id);
  const { selectedProjectId, hasNoProject } = resolvePlanningSelectedProject({
    projectIdParam: projectIdParamRaw,
    accessibleProjectIds,
    fallbackProjectId: projRowsForUI[0]?.id,
  });
  const projectIdParamAccessible =
    isPlanningProjectUuid(projectIdParamRaw) && accessibleProjectIds.includes(projectIdParamRaw);
  if (projectIdParamAccessible) {
    projRowsForUI = projRowsForUI.filter((p) => p.id === projectIdParamRaw);
  }

  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const todayISO = toISODateUTC(todayUTC);
  const defaultUserFrom = startOfMonthUTC(addMonthsUTC(todayUTC, -DEFAULT_BACK_MONTHS));
  const defaultUserTo = endOfMonthUTC(addMonthsUTC(todayUTC, DEFAULT_FORWARD_MONTHS));
  const rangeParam = getSP(sp, "range") || "default";
  const isCustomRange = rangeParam === "custom";
  const fromParam = getSP(sp, "from");
  const toParam = getSP(sp, "to");
  let userFromDate = defaultUserFrom;
  let userToDate = defaultUserTo;
  if (isCustomRange) {
    const parsedFrom = parseISODateUTC(fromParam);
    const parsedTo = parseISODateUTC(toParam);
    userFromDate = parsedFrom ?? (parsedTo ?? defaultUserFrom);
    userToDate = parsedTo ?? (parsedFrom ?? defaultUserTo);
    if (userFromDate.getTime() > userToDate.getTime()) {
      const tmp = userFromDate;
      userFromDate = userToDate;
      userToDate = tmp;
    }
  }
  const gridFromDate = startOfMonthUTC(isCustomRange ? addDaysUTC(userFromDate, -ANCHOR_OFFSET_DAYS) : userFromDate);
  const gridToDate = endOfMonthUTC(userToDate);
  const gridFromISO = toISODateUTC(gridFromDate);
  const gridToISO = toISODateUTC(gridToDate);

  const colsParam = getSP(sp, "cols");
  const colsSet = new Set(colsParam.split(",").map((x) => x.trim()).filter(Boolean));
  const showDepartment = colsParam ? colsSet.has("dept") : true;
  const showCompany = colsParam ? colsSet.has("company") : true;
  const showPosition = colsParam ? colsSet.has("position") : false;

  let systemTypes: SystemTypeCatalogRow[] | null =
    ((sysRpc as unknown) as { data?: SystemTypeCatalogRow[] | null })?.data ?? null;
  if (!systemTypes) {
    const fallback = await supabase
      .from("system_planning_types")
      .select("id, code, label_default, allows_project, sort_order_default")
      .order("sort_order_default", { ascending: true });
    systemTypes = (fallback.data ?? []).map((s) => ({
      system_type_id: s.id,
      code: s.code,
      label: s.label_default,
      allows_project: s.allows_project,
      sort_order: s.sort_order_default,
      is_enabled: true,
      is_favorite: false,
      default_hours: null,
    }));
  }
  let sys = (systemTypes ?? []) as SystemTypeCatalogRow[];
  type TypeSettingRow = {
    system_type_id: string;
    is_enabled: boolean | null;
    is_favorite: boolean | null;
    label_override: string | null;
    sort_order_override: number | null;
    color_hex: string | null;
    default_hours: number | null;
  };
  const toStrNull = (v: unknown): string | null => {
    if (v == null) return null;
    if (typeof v === "string") return v;
    return String(v);
  };
  const toBoolNull = (v: unknown): boolean | null => {
    if (v == null) return null;
    if (typeof v === "boolean") return v;
    if (typeof v === "number") return v === 1 ? true : v === 0 ? false : null;
    if (typeof v === "string") {
      const s = v.trim().toLowerCase();
      if (s === "true" || s === "1") return true;
      if (s === "false" || s === "0") return false;
    }
    return null;
  };
  const toNumNull = (v: unknown): number | null => {
    if (v == null) return null;
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
    return Number.isFinite(n) ? n : null;
  };
  const settingsById = new Map<string, TypeSettingRow>();
  for (const raw of (tsetRes?.data ?? []) as unknown[]) {
    if (!isRecord(raw)) continue;
    const id = toStrNull(raw.system_type_id) ?? "";
    if (!id) continue;
    settingsById.set(id, {
      system_type_id: id,
      is_enabled: toBoolNull(raw.is_enabled),
      is_favorite: toBoolNull(raw.is_favorite),
      label_override: toStrNull(raw.label_override),
      sort_order_override: toNumNull(raw.sort_order_override),
      color_hex: toStrNull(raw.color_hex),
      default_hours: toNumNull(raw.default_hours),
    });
  }
  sys = sys.map((s) => {
    const st = settingsById.get(String(s.system_type_id)) ?? null;
    const labelOverride = st?.label_override != null ? String(st?.label_override) : "";
    const label = labelOverride.trim() ? labelOverride : String(s.label);
    const sortOverride = st?.sort_order_override != null ? Number(st?.sort_order_override) : null;
    const sort_order = Number.isFinite(Number(sortOverride)) ? Number(sortOverride) : Number(s.sort_order ?? 100);
    const color_hex = st?.color_hex != null ? String(st?.color_hex) : null;
    const default_hours = st ? st.default_hours : toNumNull((s as { default_hours?: unknown }).default_hours);
    return {
      ...s,
      label,
      sort_order,
      is_enabled: Boolean((st?.is_enabled ?? s.is_enabled) ?? true),
      is_favorite: Boolean((st?.is_favorite ?? s.is_favorite) ?? false),
      color_hex,
      default_hours,
    };
  });

  const modeRaw = getSP(sp, "mode") || "ALL";
  const mode: FilterMode = modeRaw === "TYPE" || modeRaw === "PROJECT" ? (modeRaw as FilterMode) : "ALL";
  const typeCode = mode === "TYPE" ? getSP(sp, "type") || null : null;
  const projNull = getSP(sp, "projNull") == "1";
  const projSel = getSP(sp, "proj") || null;
  const projectFilterId = projNull ? null : projSel && projSel !== V_ALL && projSel !== V_NONE ? projSel : null;
  const projectNullOnly = projNull;

  const viewParam = (getSP(sp, "view") || "week").toLowerCase();
  const initialView = ["day", "week", "month", "quarter", "year"].includes(viewParam) ? viewParam : "week";
  const calDateParam = getSP(sp, "calDate");
  const initialCalDate = parseISODateUTC(calDateParam) ? calDateParam : todayISO;

  const payloadRes = await supabase.rpc("project_calendar_fetch_v2", {
    p_project_id: toPlanningRpcProjectId(selectedProjectId),
    p_date_from: gridFromISO,
    p_date_to: gridToISO,
    p_filter_mode: mode,
    p_project_filter_id: projectFilterId,
    p_people_filter: "ACTIVE",
    p_project_null_only: projectNullOnly,
    p_type_code: typeCode,
  });
  const workLineProjectIds = projRowsForUI.map((p) => p.id);
  const workLineRes =
    workLineProjectIds.length > 0
      ? await supabase
          .from("project_work_lines")
          .select("id, project_id, position, title")
          .in("project_id", workLineProjectIds)
          .eq("is_visible_to_crew", true)
          .order("position", { ascending: true })
      : { data: [] as PlanningWorkLine[], error: null };
  if (payloadRes.error) {
    return {
      kind: "error",
      locale,
      messages,
      t,
      payload: { error: "project_calendar_fetch_failed", details: payloadRes.error },
    };
  }
  const data = (payloadRes.data as CalendarPayload) ?? { project: null, people: [], entries: [] };
  const workLines: PlanningWorkLine[] = (workLineRes.data ?? []).map((row) => ({
    id: String(row.id),
    project_id: String(row.project_id),
    position: Number(row.position),
    title: String(row.title ?? ""),
  }));
  const peopleScoped = projectIdParamAccessible
    ? filterPlanningPeopleForProjectScope(data.people ?? [], projectIdParamRaw)
    : data.people ?? [];
  const memberRowIds = projectIdParamAccessible
    ? new Set(peopleScoped.map((p) => p.row_id))
    : null;
  const entriesFiltered = projectIdParamAccessible
    ? filterPlanningEntriesForProjectScope(data.entries ?? [], projectIdParamRaw).filter(
        (e) => e.employee_id != null && memberRowIds!.has(e.employee_id),
      )
    : data.entries ?? [];
  const costCentersForUI: CostCenterRow[] = costCenterRows.map((cc) => ({
    id: cc.id,
    label: formatCostCenterOptionLabel(cc),
  }));
  const defaultCostCenterId = costCenterRows.find((cc) => cc.is_default)?.id ?? null;

  return {
    kind: "ok",
    locale,
    messages,
    t,
    data: {
      locale,
      messages,
      selectedProjectId,
      hasNoProject,
      initialView,
      initialDate: initialCalDate,
      people: peopleScoped,
      entries: entriesFiltered,
      workLines,
      systemTypes: sys,
      projects: projRowsForUI.map((p) => ({ id: p.id, code: p.code, name: p.name })),
      costCenters: costCentersForUI,
      defaultCostCenterId,
      showDepartment,
      showCompany,
      showPosition,
      roles: rolesList,
      currentEmployeeId,
      canSeeOverallCalendar: overallCalendarAllowed,
    },
  };
}
