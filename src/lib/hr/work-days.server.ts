import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/*
 * Arbeitstage und Soll-Stunden je Person aus dem Arbeitszeitmodell
 * (hr_core_employee_work_schedules) und genehmigtem Urlaub. Gemeinsam genutzt von der
 * Claude-Anbindung und der täglichen Erinnerung. Feiertage kennt Simplave nicht.
 */

export function addDays(date: string, days: number): string {
  const t = Date.parse(`${date}T00:00:00Z`) + days * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export function isoWeekday(date: string): number {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export type Schedule = {
  valid_from: string;
  valid_to: string | null;
  weekly_target_hours: number | null;
  work_days_per_week: number | null;
  day_hours: (number | null)[];
};

export async function loadSchedules(supabase: SupabaseClient, employeeIds: string[]): Promise<Map<string, Schedule[]>> {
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
export function targetForDay(schedules: Schedule[] | undefined, date: string): { hours: number; fromSchedule: boolean } {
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

export async function loadApprovedLeave(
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

