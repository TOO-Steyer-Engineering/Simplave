"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Routes } from "@/lib/routes";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { resolveEmployeeId } from "@/lib/hr/resolve-employee";
import { buildPunchHistory, type PunchHistoryWeek } from "@/lib/hr/punch-history";
import { DEFAULT_TENANT_TIME_ZONE, loadTenantTimeZone, validTimeZone } from "@/lib/hr/tenant-timezone.server";
import {
  mapPunchState,
  type PunchProject,
  type PunchSegmentType,
  type PunchState,
  type PunchStateResult,
  type PunchActionResult,
  type RawStatus,
} from "./punch-clock-shared";

export type {
  PunchProject,
  PunchSegmentType,
  PunchHistorySegment,
  PunchState,
  PunchStateResult,
  PunchActionResult,
} from "./punch-clock-shared";

async function requireEmployee() {
  const ctx = await requireRequestAccessContext("/auth");
  const employeeId = await resolveEmployeeId(ctx.supabase, ctx.user.id);
  if (!employeeId) return { ok: false as const, error: "no_employee" };
  return { ok: true as const, supabase: ctx.supabase, employeeId };
}

async function loadActiveProjects(supabase: SupabaseClient): Promise<PunchProject[]> {
  const { data } = await supabase
    .from("projects")
    .select("id, code, name")
    .eq("status", "ACTIVE")
    .order("name");
  return (data ?? []) as PunchProject[];
}

export async function getPunchState(): Promise<PunchStateResult> {
  const ctx = await requireEmployee();
  if (!ctx.ok) return ctx;
  const { supabase, employeeId } = ctx;
  const [todayRes, statusRes, projects] = await Promise.all([
    supabase.rpc("hr_punch_today", { p_employee_id: employeeId }),
    supabase.rpc("hr_punch_status", { p_employee_id: employeeId }),
    loadActiveProjects(supabase),
  ]);
  // Fail loud: never present a silent "clocked-out" state on a backend error,
  // otherwise the user could double clock-in against a stale UI.
  if (statusRes.error) return { ok: false, error: statusRes.error.message };
  if (todayRes.error) return { ok: false, error: todayRes.error.message };
  const today = (todayRes.data as string) ?? new Date().toISOString().slice(0, 10);
  const segmentsRes = await supabase
    .from("hr_core_work_session_segments")
    .select("id, segment_type, project_id, started_at, ended_at, hr_core_work_sessions!inner(work_date)")
    .eq("employee_id", employeeId)
    .eq("hr_core_work_sessions.work_date", today)
    .order("started_at");
  if (segmentsRes.error) return { ok: false, error: segmentsRes.error.message };
  const state = mapPunchState((statusRes.data as RawStatus) ?? null, today, projects);
  return {
    ok: true,
    employeeId,
    ...state,
    segments: (segmentsRes.data ?? []) as PunchState["segments"],
  };
}

async function runPunch(fn: string, args: Record<string, unknown>): Promise<PunchActionResult> {
  const ctx = await requireEmployee();
  if (!ctx.ok) return ctx;
  const { error } = await ctx.supabase.rpc(fn, { p_employee_id: ctx.employeeId, ...args });
  if (error) return { ok: false, error: error.message };
  revalidatePath(Routes.dashboard);
  return { ok: true };
}

export async function punchClockIn(): Promise<PunchActionResult> {
  return runPunch("hr_punch_clock_in", {});
}
export async function punchClockOut(): Promise<PunchActionResult> {
  return runPunch("hr_punch_clock_out", {});
}
export async function punchSwitchSegment(
  segmentType: PunchSegmentType,
  projectId: string | null,
  workLineId: string | null = null
): Promise<PunchActionResult> {
  return runPunch("hr_punch_switch_segment", {
    p_segment_type: segmentType,
    p_project_id: projectId,
    p_project_work_line_id: workLineId,
  });
}
export async function punchBookDay(): Promise<PunchActionResult> {
  const ctx = await requireEmployee();
  if (!ctx.ok) return ctx;
  const { data: today } = await ctx.supabase.rpc("hr_punch_today", { p_employee_id: ctx.employeeId });
  const { error } = await ctx.supabase.rpc("hr_punch_book_day", {
    p_employee_id: ctx.employeeId,
    p_work_date: (today as string) ?? new Date().toISOString().slice(0, 10),
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath(Routes.dashboard);
  return { ok: true };
}

/**
 * Zeit nachtragen mit Datum (auch für vergangene Tage). Start und Ende kommen als
 * ISO-Zeitpunkt vom Gerät (lokale Uhrzeit am gewählten Tag), wie in der Zeiterfassung.
 */
export async function punchManualEntryOnDate(input: {
  workDate: string;
  startedAt: string;
  endedAt: string;
  projectId: string | null;
  breakMinutes?: number;
  breakStartedAt?: string | null;
}): Promise<PunchActionResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.workDate)) return { ok: false, error: "PUNCH_MANUAL_INVALID_RANGE" };
  const started = Date.parse(input.startedAt);
  const ended = Date.parse(input.endedAt);
  if (!Number.isFinite(started) || !Number.isFinite(ended) || ended <= started) {
    return { ok: false, error: "PUNCH_MANUAL_INVALID_RANGE" };
  }
  const breakMinutes = Math.max(0, Math.trunc(Number(input.breakMinutes ?? 0)) || 0);
  if (breakMinutes * 60_000 >= ended - started) return { ok: false, error: "PUNCH_MANUAL_BREAK_TOO_LONG" };
  const breakStart = breakMinutes > 0 && input.breakStartedAt ? Date.parse(input.breakStartedAt) : NaN;
  if (Number.isFinite(breakStart) && (breakStart < started || breakStart + breakMinutes * 60_000 > ended)) {
    return { ok: false, error: "PUNCH_MANUAL_BREAK_OUTSIDE" };
  }
  return runPunch("hr_punch_manual_entry", {
    p_work_date: input.workDate,
    p_started_at: new Date(started).toISOString(),
    p_ended_at: new Date(ended).toISOString(),
    p_break_minutes: breakMinutes,
    p_project_id: input.projectId,
    p_note: null,
    p_project_work_line_id: null,
    p_break_started_at: Number.isFinite(breakStart) ? new Date(breakStart).toISOString() : null,
  });
}

export async function punchManualEntry(
  startTime: string,
  endTime: string,
  projectId: string | null,
  workLineId: string | null = null
): Promise<PunchActionResult> {
  const segmentType = projectId ? "PROJECT" : "INTERNAL";
  return runPunch("hr_punch_manual_entry", {
    p_start_time: startTime,
    p_end_time: endTime,
    p_segment_type: segmentType,
    p_project_id: projectId,
    p_project_work_line_id: workLineId,
  });
}

export type PunchHistoryResult =
  | { ok: true; weeks: PunchHistoryWeek[]; employeeId: string }
  | { ok: false; error: string };

/** Eigene Stempelzeiten der letzten Wochen als KW-Liste mit Summen (Verlauf im Stempel-Widget). */
export async function getPunchHistory(weeks = 8, timeZone?: string): Promise<PunchHistoryResult> {
  const ctx = await requireEmployee();
  if (!ctx.ok) return ctx;
  const { supabase, employeeId } = ctx;
  const span = Math.min(Math.max(Math.trunc(weeks), 1), 26);
  const from = new Date(Date.now() - span * 7 * 86_400_000).toISOString().slice(0, 10);
  const segmentsRes = await supabase
    .from("hr_core_work_session_segments")
    .select("segment_type, project_id, started_at, ended_at, hr_core_work_sessions!inner(work_date)")
    .eq("employee_id", employeeId)
    .gte("hr_core_work_sessions.work_date", from)
    .order("started_at");
  if (segmentsRes.error) return { ok: false, error: segmentsRes.error.message };
  const rows = (segmentsRes.data ?? []).flatMap((row) => {
    const session = row.hr_core_work_sessions as { work_date?: string } | { work_date?: string }[] | null;
    const workDate = Array.isArray(session) ? session[0]?.work_date : session?.work_date;
    if (!workDate) return [];
    return [
      {
        segment_type: String(row.segment_type),
        project_id: (row.project_id as string | null) ?? null,
        work_date: String(workDate),
        started_at: String(row.started_at),
        ended_at: (row.ended_at as string | null) ?? null,
      },
    ];
  });
  const projectIds = [...new Set(rows.map((r) => r.project_id).filter((id): id is string => Boolean(id)))];
  const { data: projectRows } =
    projectIds.length > 0
      ? await supabase.from("projects").select("id, code, name").in("id", projectIds)
      : { data: [] as Array<{ id: string; code: string | null; name: string }> };
  const labels = new Map(
    (projectRows ?? []).map((p) => [p.id as string, p.code ? `${p.code} · ${p.name}` : String(p.name)]),
  );
  const { data: employeeRow } = await supabase
    .from("hr_core_employees")
    .select("tenant_id")
    .eq("id", employeeId)
    .maybeSingle();
  // Zeitzone des Browsers (dort wird eingetragen und angezeigt), sonst die der Firma.
  const zone =
    validTimeZone(timeZone) ??
    (employeeRow?.tenant_id
      ? await loadTenantTimeZone(supabase, String(employeeRow.tenant_id))
      : DEFAULT_TENANT_TIME_ZONE);
  return {
    ok: true,
    weeks: buildPunchHistory(rows, (id) => labels.get(id) ?? "", Date.now(), zone),
    employeeId,
  };
}
