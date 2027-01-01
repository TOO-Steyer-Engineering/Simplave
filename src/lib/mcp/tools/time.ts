import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { hasHrCoreManageRole } from "@/lib/hr/hr-roles";
import { getCurrentUserRoles } from "@/lib/server/request-context";

import { optInt, optString, optUuid, reqString, reqUuid, requireConfirmed } from "../args";
import { McpToolError, type McpTool, type McpToolContext } from "../tool-types";

/*
 * Zeiterfassung für Claude: eigene Zeiten eintragen, ändern, löschen, fehlende Tage finden und
 * Stunden auswerten. Schreiben läuft über dieselben Datenbankfunktionen wie die Zeiterfassung
 * (hr_punch_manual_entry/update/delete); die erlauben nur die eigene Person und prüfen
 * Überschneidungen selbst. Auswertungen über andere Personen nur mit Personal-Rechten.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MAX_RANGE_DAYS = 366;

const PUNCH_ERRORS: Record<string, string> = {
  PUNCH_FORBIDDEN: "Only the person themselves can record or change their own time entries.",
  PUNCH_EMPLOYEE_NOT_FOUND: "No employee profile found for this user in the active company.",
  PUNCH_MANUAL_INVALID_RANGE: "End must be after start.",
  PUNCH_MANUAL_BREAK_TOO_LONG: "The break is longer than the working time.",
  PUNCH_MANUAL_BREAK_OUTSIDE: "The break must lie between start and end.",
  PUNCH_MANUAL_OVERLAP: "This overlaps with another entry on that day. Check get_timesheet and change or delete the other entry first.",
  PUNCH_MANUAL_NOT_FOUND: "Entry not found or it was recorded with the punch clock (those can only be changed in Simplave).",
  PUNCH_SESSION_NOT_FOUND: "Entry not found.",
  PUNCH_SESSION_STILL_OPEN: "This entry is still running (punched in). Punch out in Simplave first.",
  PROJECT_NOT_ASSIGNED: "The user may not book on this project. Use list_bookable_projects.",
};

function punchError(message: string): McpToolError {
  const code = Object.keys(PUNCH_ERRORS).find((k) => message.includes(k));
  return new McpToolError(code ? PUNCH_ERRORS[code] : `Simplave refused the entry: ${message}`);
}

function reqDate(args: Record<string, unknown>, key: string): string {
  const v = reqString(args, key, 10);
  if (!DATE_RE.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) {
    throw new McpToolError(`${key} must be a date YYYY-MM-DD`);
  }
  return v;
}

function optTime(args: Record<string, unknown>, key: string): string | null {
  const v = optString(args, key, 5);
  if (v === null) return null;
  if (!TIME_RE.test(v)) throw new McpToolError(`${key} must be a local time HH:MM (24h)`);
  return v;
}

function reqTimeZone(args: Record<string, unknown>): string {
  const tz = reqString(args, "time_zone", 64);
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
  } catch {
    throw new McpToolError(`Unknown time zone: ${tz}`);
  }
  return tz;
}

/** Versatz der Zone zu UTC in Millisekunden zum Zeitpunkt `ms`. */
function zoneOffsetMs(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** Ortszeit (Datum + HH:MM in der Zone) → UTC-Millisekunden, auch über Sommerzeitwechsel. */
export function localToUtcMs(date: string, time: string, timeZone: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  let utc = naive - zoneOffsetMs(naive, timeZone);
  utc = naive - zoneOffsetMs(utc, timeZone);
  return utc;
}

function localClock(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone }).format(
    new Date(ms),
  );
}

function addDays(date: string, days: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + days * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function isoWeekday(date: string): number {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

async function ownEmployee(ctx: McpToolContext): Promise<{ id: string; name: string }> {
  if (!ctx.tenantId) throw new McpToolError("No active company.");
  const { data } = await ctx.supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name")
    .eq("user_id", ctx.user.id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();
  if (!data) throw new McpToolError("The user has no employee profile in the active company, so no time can be recorded.");
  const row = data as { id: string; first_name: string | null; last_name: string | null };
  return { id: row.id, name: `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim() };
}

/** Wessen Zeiten darf der Aufrufer lesen: die eigenen immer, andere nur mit Personal-Rechten. */
async function readableEmployees(
  ctx: McpToolContext,
  requested: string | null,
): Promise<{ hr: boolean; employees: { id: string; name: string }[] }> {
  if (!ctx.tenantId) throw new McpToolError("No active company.");
  const hr = hasHrCoreManageRole(await getCurrentUserRoles());
  const { data: me } = await ctx.supabase
    .from("hr_core_employees")
    .select("id")
    .eq("user_id", ctx.user.id)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();
  const myId = (me as { id: string } | null)?.id ?? null;

  if (!hr) {
    if (!myId) throw new McpToolError("The user has no employee profile in the active company.");
    if (requested && requested !== myId) {
      throw new McpToolError("Only people with HR rights can see other employees' hours.");
    }
    const self = await ownEmployee(ctx);
    return { hr, employees: [self] };
  }

  let query = ctx.supabase
    .from("hr_core_employees")
    .select("id, first_name, last_name, is_active")
    .eq("tenant_id", ctx.tenantId);
  if (requested) query = query.eq("id", requested);
  else query = query.eq("is_active", true);
  const { data } = await query.order("last_name").limit(500);
  const employees = ((data ?? []) as { id: string; first_name: string | null; last_name: string | null }[]).map((e) => ({
    id: e.id,
    name: `${e.first_name ?? ""} ${e.last_name ?? ""}`.trim(),
  }));
  if (requested && employees.length === 0) throw new McpToolError("Employee not found in the active company.");
  return { hr, employees };
}

type SegmentRow = {
  employee_id: string;
  segment_type: string;
  project_id: string | null;
  started_at: string;
  ended_at: string | null;
  session_id: string;
  hr_core_work_sessions: { work_date: string } | { work_date: string }[] | null;
};

async function loadSegments(
  supabase: SupabaseClient,
  employeeIds: string[],
  from: string,
  to: string,
): Promise<(SegmentRow & { work_date: string })[]> {
  const out: (SegmentRow & { work_date: string })[] = [];
  const page = 1000;
  for (let offset = 0; offset < 50_000; offset += page) {
    const { data, error } = await supabase
      .from("hr_core_work_session_segments")
      .select("employee_id, segment_type, project_id, started_at, ended_at, session_id, hr_core_work_sessions!inner(work_date)")
      .in("employee_id", employeeIds)
      .gte("hr_core_work_sessions.work_date", from)
      .lte("hr_core_work_sessions.work_date", to)
      .order("started_at")
      .range(offset, offset + page - 1);
    if (error) throw new McpToolError(`Could not read time entries: ${error.message}`);
    const rows = (data ?? []) as SegmentRow[];
    for (const r of rows) {
      const s = Array.isArray(r.hr_core_work_sessions) ? r.hr_core_work_sessions[0] : r.hr_core_work_sessions;
      if (s?.work_date) out.push({ ...r, work_date: s.work_date });
    }
    if (rows.length < page) break;
  }
  return out;
}

function reqRange(args: Record<string, unknown>): { from: string; to: string } {
  const from = reqDate(args, "from");
  const to = reqDate(args, "to");
  if (to < from) throw new McpToolError("to must not be before from");
  if (daysBetween(from, to) > MAX_RANGE_DAYS) throw new McpToolError(`At most ${MAX_RANGE_DAYS} days per request.`);
  return { from, to };
}

type Schedule = {
  valid_from: string;
  valid_to: string | null;
  weekly_target_hours: number | null;
  work_days_per_week: number | null;
  day_hours: (number | null)[];
};

async function loadSchedules(supabase: SupabaseClient, employeeIds: string[]): Promise<Map<string, Schedule[]>> {
  const { data } = await supabase
    .from("hr_core_employee_work_schedules")
    .select(
      "employee_id, valid_from, valid_to, weekly_target_hours, work_days_per_week, monday_hours, tuesday_hours, wednesday_hours, thursday_hours, friday_hours, saturday_hours, sunday_hours",
    )
    .in("employee_id", employeeIds);
  const map = new Map<string, Schedule[]>();
  for (const r of (data ?? []) as Record<string, unknown>[]) {
    const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
    const list = map.get(String(r.employee_id)) ?? [];
    list.push({
      valid_from: String(r.valid_from),
      valid_to: r.valid_to ? String(r.valid_to) : null,
      weekly_target_hours: num(r.weekly_target_hours),
      work_days_per_week: num(r.work_days_per_week),
      day_hours: [
        num(r.monday_hours),
        num(r.tuesday_hours),
        num(r.wednesday_hours),
        num(r.thursday_hours),
        num(r.friday_hours),
        num(r.saturday_hours),
        num(r.sunday_hours),
      ],
    });
    map.set(String(r.employee_id), list);
  }
  return map;
}

/** Soll-Stunden eines Tages laut Arbeitszeitmodell; ohne Modell 8 h Mo–Fr. */
function targetForDay(schedules: Schedule[] | undefined, date: string): { hours: number; fromSchedule: boolean } {
  const wd = isoWeekday(date);
  const s = (schedules ?? [])
    .filter((x) => x.valid_from <= date && (!x.valid_to || x.valid_to >= date))
    .sort((a, b) => (a.valid_from < b.valid_from ? 1 : -1))[0];
  if (!s) return { hours: wd <= 5 ? 8 : 0, fromSchedule: false };
  if (s.day_hours.some((h) => h !== null && h > 0)) return { hours: s.day_hours[wd - 1] ?? 0, fromSchedule: true };
  const days = Math.min(7, Math.max(1, s.work_days_per_week ?? 5));
  const weekly = s.weekly_target_hours ?? 40;
  return { hours: wd <= days ? weekly / days : 0, fromSchedule: true };
}

async function loadApprovedLeave(
  supabase: SupabaseClient,
  employeeIds: string[],
  from: string,
  to: string,
): Promise<Map<string, Set<string>>> {
  const { data } = await supabase
    .from("hr_core_leave_requests")
    .select("employee_id, start_date, end_date, status")
    .in("employee_id", employeeIds)
    .eq("status", "APPROVED")
    .lte("start_date", to)
    .gte("end_date", from);
  const map = new Map<string, Set<string>>();
  for (const r of (data ?? []) as { employee_id: string; start_date: string; end_date: string }[]) {
    const set = map.get(r.employee_id) ?? new Set<string>();
    for (let d = r.start_date < from ? from : r.start_date; d <= r.end_date && d <= to; d = addDays(d, 1)) set.add(d);
    map.set(r.employee_id, set);
  }
  return map;
}

function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

// ---------------------------------------------------------------------------------------------

export const listBookableProjects: McpTool = {
  name: "list_bookable_projects",
  title: "Projects the user can book time on",
  description: "Active projects the signed-in user may record time on (same list as in Simplave's time tracking).",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true },
  async run(_args, ctx) {
    const { data, error } = await ctx.supabase.rpc("hr_bookable_projects");
    if (error) throw new McpToolError(error.message);
    const rows = (data ?? []) as { id: string; code: string | null; name: string; finance_customer_id: string | null }[];
    const customerIds = [...new Set(rows.map((r) => r.finance_customer_id).filter((x): x is string => Boolean(x)))];
    const { data: customers } = customerIds.length
      ? await ctx.supabase.schema("finance").from("customers").select("id, name").in("id", customerIds)
      : { data: [] };
    const names = new Map(((customers ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));
    return {
      projects: rows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        customer: r.finance_customer_id ? names.get(r.finance_customer_id) ?? null : null,
      })),
    };
  },
};

const ENTRY_PROPS = {
  date: { type: "string", description: "Work day YYYY-MM-DD (local date of the start)" },
  start: { type: "string", description: "Local start time HH:MM (24h)" },
  end: { type: "string", description: "Local end time HH:MM (24h). Earlier than start means the next day (night shift)." },
  break_minutes: { type: "integer", minimum: 0, maximum: 600, description: "Unpaid break in minutes" },
  break_start: { type: "string", description: "Optional local start of the break HH:MM" },
  project_id: { type: "string", description: "Project from list_bookable_projects; omit for internal work" },
  note: { type: "string", description: "Comment shown on the timesheet" },
  time_zone: {
    type: "string",
    description:
      "IANA time zone in which the user states the times, e.g. Europe/Berlin. Use the user's own time zone; ask if unsure. Do not assume the company's time zone.",
  },
};

function buildTimes(args: Record<string, unknown>, date: string, start: string, end: string, tz: string) {
  const startedMs = localToUtcMs(date, start, tz);
  let endedMs = localToUtcMs(date, end, tz);
  if (endedMs <= startedMs) endedMs = localToUtcMs(addDays(date, 1), end, tz);
  const breakMinutes = optInt(args, "break_minutes", 0, 600) ?? 0;
  const breakStart = optTime(args, "break_start");
  let breakStartedMs: number | null = null;
  if (breakMinutes > 0 && breakStart) {
    breakStartedMs = localToUtcMs(date, breakStart, tz);
    if (breakStartedMs < startedMs) breakStartedMs = localToUtcMs(addDays(date, 1), breakStart, tz);
  }
  if (breakMinutes * 60_000 >= endedMs - startedMs) throw new McpToolError(PUNCH_ERRORS.PUNCH_MANUAL_BREAK_TOO_LONG);
  return { startedMs, endedMs, breakMinutes, breakStartedMs };
}

function entrySummary(
  sessionId: string | null,
  date: string,
  t: { startedMs: number; endedMs: number; breakMinutes: number },
  tz: string,
  projectId: string | null,
) {
  return {
    session_id: sessionId,
    date,
    start: localClock(t.startedMs, tz),
    end: localClock(t.endedMs, tz),
    break_minutes: t.breakMinutes,
    hours: round2((t.endedMs - t.startedMs) / 3_600_000 - t.breakMinutes / 60),
    project_id: projectId,
    time_zone: tz,
    open_in_simplave: "/dashboard/self-service/timetracking",
  };
}

export const createTimeEntry: McpTool = {
  name: "create_time_entry",
  title: "Record working time",
  description:
    "Records a working time entry for the signed-in user (only their own time). Confirm date, times, break and project with the user in the chat if anything is unclear. Entries can be changed or deleted afterwards.",
  inputSchema: {
    type: "object",
    properties: ENTRY_PROPS,
    required: ["date", "start", "end", "time_zone"],
    additionalProperties: false,
  },
  audit: true,
  async run(args, ctx) {
    const me = await ownEmployee(ctx);
    const date = reqDate(args, "date");
    const start = optTime(args, "start");
    const end = optTime(args, "end");
    if (!start || !end) throw new McpToolError("start and end are required (HH:MM)");
    const tz = reqTimeZone(args);
    const projectId = optUuid(args, "project_id");
    const note = optString(args, "note", 500);
    const t = buildTimes(args, date, start, end, tz);

    const { error } = await ctx.supabase.rpc("hr_punch_manual_entry", {
      p_employee_id: me.id,
      p_work_date: date,
      p_started_at: new Date(t.startedMs).toISOString(),
      p_ended_at: new Date(t.endedMs).toISOString(),
      p_break_minutes: t.breakMinutes,
      p_project_id: projectId,
      p_note: note,
      p_project_work_line_id: null,
      p_break_started_at: t.breakStartedMs === null ? null : new Date(t.breakStartedMs).toISOString(),
    });
    if (error) throw punchError(error.message);

    const { data: created } = await ctx.supabase
      .from("hr_core_work_sessions")
      .select("id")
      .eq("employee_id", me.id)
      .eq("work_date", date)
      .eq("started_at", new Date(t.startedMs).toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return { status: "recorded", employee: me.name, ...entrySummary((created as { id: string } | null)?.id ?? null, date, t, tz, projectId) };
  },
};

export const updateTimeEntry: McpTool = {
  name: "update_time_entry",
  title: "Change a time entry",
  description:
    "Changes one of the user's own manually recorded entries (session_id from get_timesheet). Give all fields as they should be afterwards; omitted fields keep their current value.",
  inputSchema: {
    type: "object",
    properties: { session_id: { type: "string" }, ...ENTRY_PROPS },
    required: ["session_id", "time_zone"],
    additionalProperties: false,
  },
  audit: true,
  async run(args, ctx) {
    const me = await ownEmployee(ctx);
    const sessionId = reqUuid(args, "session_id");
    const tz = reqTimeZone(args);
    const { data: session } = await ctx.supabase
      .from("hr_core_work_sessions")
      .select("id, employee_id, work_date, origin, note")
      .eq("id", sessionId)
      .maybeSingle();
    const s = session as { id: string; employee_id: string; work_date: string; origin: string; note: string | null } | null;
    if (!s || s.employee_id !== me.id) throw new McpToolError("Entry not found among the user's own entries.");
    if (s.origin !== "manual") throw new McpToolError(PUNCH_ERRORS.PUNCH_MANUAL_NOT_FOUND);

    const { data: segs } = await ctx.supabase
      .from("hr_core_work_session_segments")
      .select("segment_type, project_id, started_at, ended_at")
      .eq("session_id", sessionId)
      .order("started_at");
    const segments = (segs ?? []) as { segment_type: string; project_id: string | null; started_at: string; ended_at: string | null }[];
    if (segments.length === 0) throw new McpToolError("Entry has no time segments.");
    const first = Date.parse(segments[0].started_at);
    const last = Math.max(...segments.map((x) => Date.parse(x.ended_at ?? x.started_at)));
    const breaks = segments.filter((x) => x.segment_type === "BREAK");
    const currentBreak = breaks.reduce((sum, b) => sum + (Date.parse(b.ended_at ?? b.started_at) - Date.parse(b.started_at)), 0) / 60_000;
    const currentProject = segments.find((x) => x.segment_type === "PROJECT")?.project_id ?? null;

    const date = optString(args, "date", 10) ? reqDate(args, "date") : s.work_date;
    if (date !== s.work_date) throw new McpToolError("The day of an entry cannot be changed; delete it and record a new one.");
    const start = optTime(args, "start") ?? localClock(first, tz);
    const end = optTime(args, "end") ?? localClock(last, tz);
    const merged: Record<string, unknown> = {
      ...args,
      break_minutes: args.break_minutes ?? Math.round(currentBreak),
      // Lage der Pause nur behalten, wenn sich Start, Ende und Dauer nicht ändern; sonst wie in der App mittig.
      break_start:
        args.break_start ??
        (breaks[0] && args.break_minutes === undefined && args.start === undefined && args.end === undefined
          ? localClock(Date.parse(breaks[0].started_at), tz)
          : undefined),
    };
    const t = buildTimes(merged, date, start, end, tz);
    const projectId = "project_id" in args ? optUuid(args, "project_id") : currentProject;
    const note = "note" in args ? optString(args, "note", 500) : s.note;

    const { error } = await ctx.supabase.rpc("hr_punch_manual_update", {
      p_session_id: sessionId,
      p_started_at: new Date(t.startedMs).toISOString(),
      p_ended_at: new Date(t.endedMs).toISOString(),
      p_break_minutes: t.breakMinutes,
      p_project_id: projectId,
      p_note: note,
      p_project_work_line_id: null,
      p_break_started_at: t.breakStartedMs === null ? null : new Date(t.breakStartedMs).toISOString(),
    });
    if (error) throw punchError(error.message);
    return { status: "updated", ...entrySummary(sessionId, date, t, tz, projectId) };
  },
};

export const deleteTimeEntry: McpTool = {
  name: "delete_time_entry",
  title: "Delete a time entry",
  description:
    "Deletes one of the user's own finished entries (session_id from get_timesheet). Show the user which entry will be deleted and call with confirmed: true only after explicit approval.",
  inputSchema: {
    type: "object",
    properties: {
      session_id: { type: "string" },
      confirmed: { type: "boolean", description: "true only after the user explicitly approved deleting this entry" },
    },
    required: ["session_id", "confirmed"],
    additionalProperties: false,
  },
  annotations: { destructiveHint: true },
  audit: true,
  async run(args, ctx) {
    const me = await ownEmployee(ctx);
    const sessionId = reqUuid(args, "session_id");
    requireConfirmed(args, "Deleting a time entry");
    const { data: session } = await ctx.supabase
      .from("hr_core_work_sessions")
      .select("id, employee_id, work_date, origin, ended_at")
      .eq("id", sessionId)
      .maybeSingle();
    const s = session as { employee_id: string; work_date: string; origin: string; ended_at: string | null } | null;
    if (!s || s.employee_id !== me.id) throw new McpToolError("Entry not found among the user's own entries.");
    if (!s.ended_at) throw new McpToolError(PUNCH_ERRORS.PUNCH_SESSION_STILL_OPEN);
    const { error } = await ctx.supabase.rpc(s.origin === "manual" ? "hr_punch_manual_delete" : "hr_punch_session_delete", {
      p_session_id: sessionId,
    });
    if (error) throw punchError(error.message);
    return { status: "deleted", session_id: sessionId, date: s.work_date };
  },
};

export const missingTimeEntries: McpTool = {
  name: "missing_time_entries",
  title: "Work days without time entries",
  description:
    "Lists work days (per the employee's work schedule, up to today) without any time entry and without approved leave. Good for a daily reminder: 'Which days are still missing?'. Public holidays are not known to Simplave and may appear. Own days always; other employees only with HR rights (omit employee_id with HR rights to check everyone).",
  inputSchema: {
    type: "object",
    properties: {
      from: { type: "string", description: "YYYY-MM-DD" },
      to: { type: "string", description: "YYYY-MM-DD (days after today are ignored)" },
      employee_id: { type: "string", description: "Only this employee; default: the user, or all active employees with HR rights" },
      time_zone: { type: "string", description: "User's IANA time zone to decide what 'today' is (default Europe/Berlin)" },
    },
    required: ["from", "to"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const { from, to } = reqRange(args);
    const tz = optString(args, "time_zone", 64) ? reqTimeZone(args) : "Europe/Berlin";
    const requested = optUuid(args, "employee_id");
    const { hr, employees } = await readableEmployees(ctx, requested);
    // Ohne Personal-Rechte oder mit employee_id: genau eine Person, auch ohne Lücken zeigen.
    const selfOnly = !hr || Boolean(requested);
    const ids = employees.map((e) => e.id);
    const today = todayIn(tz);
    const until = to < today ? to : today;
    if (until < from) return { from, to, missing: [], note: "The range lies in the future." };

    const [segments, schedules, leave] = await Promise.all([
      loadSegments(ctx.supabase, ids, from, until),
      loadSchedules(ctx.supabase, ids),
      loadApprovedLeave(ctx.supabase, ids, from, until),
    ]);
    const booked = new Map<string, Set<string>>();
    for (const s of segments) {
      const set = booked.get(s.employee_id) ?? new Set<string>();
      set.add(s.work_date);
      booked.set(s.employee_id, set);
    }
    const result = employees
      .map((e) => {
        const missing: string[] = [];
        for (let d = from; d <= until; d = addDays(d, 1)) {
          if (targetForDay(schedules.get(e.id), d).hours <= 0) continue;
          if (leave.get(e.id)?.has(d)) continue;
          if (booked.get(e.id)?.has(d)) continue;
          missing.push(d);
        }
        return { employee_id: e.id, employee: e.name, missing_days: missing, count: missing.length };
      })
      .filter((r) => selfOnly || r.count > 0);
    return {
      from,
      to: until,
      employees: result,
      note: "Work days come from the work schedule (default Mon–Fri). Public holidays are not considered.",
    };
  },
};

export const hoursReport: McpTool = {
  name: "hours_report",
  title: "Hours report and statistics",
  description:
    "Evaluates recorded hours for a date range: per employee total hours, days worked, average per day, target hours from the work schedule (minus approved leave), difference (overtime/undertime), plus breakdown by customer and project and optionally by week. Own hours always; all employees only with HR rights.",
  inputSchema: {
    type: "object",
    properties: {
      from: { type: "string", description: "YYYY-MM-DD" },
      to: { type: "string", description: "YYYY-MM-DD" },
      employee_id: { type: "string", description: "Only this employee; default: the user, or all active employees with HR rights" },
      project_id: { type: "string", description: "Only hours on this project" },
      customer_id: { type: "string", description: "Only hours on projects of this customer" },
      by_week: { type: "boolean", description: "Add hours per ISO week" },
      time_zone: { type: "string", description: "User's IANA time zone to decide what 'today' is (default Europe/Berlin)" },
    },
    required: ["from", "to"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true },
  async run(args, ctx) {
    const { from, to } = reqRange(args);
    const requested = optUuid(args, "employee_id");
    const projectFilter = optUuid(args, "project_id");
    const customerFilter = optUuid(args, "customer_id");
    const byWeek = args.by_week === true;
    const { employees } = await readableEmployees(ctx, requested);
    const ids = employees.map((e) => e.id);

    const [segments, schedules, leave] = await Promise.all([
      loadSegments(ctx.supabase, ids, from, to),
      loadSchedules(ctx.supabase, ids),
      loadApprovedLeave(ctx.supabase, ids, from, to),
    ]);

    const projectIds = [...new Set(segments.map((s) => s.project_id).filter((x): x is string => Boolean(x)))];
    const { data: projects } = projectIds.length
      ? await ctx.supabase.from("projects").select("id, code, name, finance_customer_id").in("id", projectIds)
      : { data: [] };
    const projectMap = new Map(
      ((projects ?? []) as { id: string; code: string | null; name: string; finance_customer_id: string | null }[]).map((p) => [p.id, p]),
    );
    const customerIds = [...new Set([...projectMap.values()].map((p) => p.finance_customer_id).filter((x): x is string => Boolean(x)))];
    const { data: customers } = customerIds.length
      ? await ctx.supabase.schema("finance").from("customers").select("id, name").in("id", customerIds)
      : { data: [] };
    const customerNames = new Map(((customers ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]));

    const filtered = projectFilter || customerFilter;
    const today = todayIn(optString(args, "time_zone", 64) ? reqTimeZone(args) : "Europe/Berlin");
    const targetUntil = to < today ? to : today;

    const rows = employees.map((e) => {
      let total = 0;
      let running = 0;
      const days = new Set<string>();
      const perProject = new Map<string, number>();
      const perCustomer = new Map<string, number>();
      const perWeek = new Map<string, number>();
      for (const s of segments) {
        if (s.employee_id !== e.id || s.segment_type === "BREAK") continue;
        if (!s.ended_at) {
          running += 1;
          continue;
        }
        const project = s.project_id ? projectMap.get(s.project_id) : undefined;
        if (projectFilter && s.project_id !== projectFilter) continue;
        if (customerFilter && project?.finance_customer_id !== customerFilter) continue;
        const h = (Date.parse(s.ended_at) - Date.parse(s.started_at)) / 3_600_000;
        total += h;
        days.add(s.work_date);
        const pKey = project ? `${project.code ? `${project.code} ` : ""}${project.name}` : "Internal";
        perProject.set(pKey, (perProject.get(pKey) ?? 0) + h);
        const cKey = project?.finance_customer_id ? customerNames.get(project.finance_customer_id) ?? "Unknown customer" : "Internal";
        perCustomer.set(cKey, (perCustomer.get(cKey) ?? 0) + h);
        if (byWeek) {
          const d = new Date(`${s.work_date}T00:00:00Z`);
          const wd = d.getUTCDay() || 7;
          d.setUTCDate(d.getUTCDate() + 4 - wd);
          const yStart = Date.UTC(d.getUTCFullYear(), 0, 1);
          const week = Math.ceil(((d.getTime() - yStart) / 86_400_000 + 1) / 7);
          const key = `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
          perWeek.set(key, (perWeek.get(key) ?? 0) + h);
        }
      }
      let target = 0;
      let leaveDays = 0;
      let fromSchedule = false;
      if (!filtered && targetUntil >= from) {
        for (let d = from; d <= targetUntil; d = addDays(d, 1)) {
          const t = targetForDay(schedules.get(e.id), d);
          fromSchedule = fromSchedule || t.fromSchedule;
          if (t.hours <= 0) continue;
          if (leave.get(e.id)?.has(d)) {
            leaveDays += 1;
            continue;
          }
          target += t.hours;
        }
      }
      const sortDesc = (m: Map<string, number>) =>
        [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, hours]) => ({ name, hours: round2(hours) }));
      return {
        employee_id: e.id,
        employee: e.name,
        hours: round2(total),
        days_worked: days.size,
        average_per_day: days.size ? round2(total / days.size) : 0,
        ...(filtered
          ? {}
          : {
              target_hours_until_today: round2(target),
              difference: round2(total - target),
              approved_leave_days: leaveDays,
              target_source: fromSchedule ? "work schedule" : "default 8 h Mon–Fri (no work schedule)",
            }),
        running_entries: running,
        by_customer: sortDesc(perCustomer),
        by_project: sortDesc(perProject),
        ...(byWeek ? { by_week: [...perWeek.entries()].sort().map(([week, hours]) => ({ week, hours: round2(hours) })) } : {}),
      };
    });

    return {
      from,
      to,
      employees: rows,
      total_hours: round2(rows.reduce((s, r) => s + r.hours, 0)),
      notes: [
        "Hours are net (breaks excluded). Running (not yet finished) entries are not counted.",
        "Target hours count work days up to today, minus approved leave. Public holidays are not considered.",
      ],
    };
  },
};

export const TIME_TOOLS: McpTool[] = [
  listBookableProjects,
  createTimeEntry,
  updateTimeEntry,
  deleteTimeEntry,
  missingTimeEntries,
  hoursReport,
];
