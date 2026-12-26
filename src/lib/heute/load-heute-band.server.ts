import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadDashboardActionItems } from "@/lib/dashboard/dashboard-action-items";
import { normalizeAgendaEvents } from "@/lib/dashboard/aggregations/agenda";
import { loadMailAccounts } from "@/lib/mail/queries";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";
import { listTenantTasks } from "@/lib/tasks/tenant-tasks-service";
import { isActiveTenantTaskStatus } from "@/lib/tasks/tenant-tasks-types";
import { Routes } from "@/lib/routes";
import type { HeuteAttentionItem, HeuteTimelineEntry } from "@/components/heute/HeuteDayBand";

const CALENDAR_PERMS = ["calendar.read", "calendar.write", "mail.manage"];

export const loadHeuteBand = cache(async function loadHeuteBand(opts: {
  supabase: SupabaseClient;
  tenantId: string;
  userId: string;
  /** Tag des Nutzers (YYYY-MM-DD) und seine Grenzen als ISO, vom Browser in dessen Zeitzone. */
  day: string;
  dayStart: string;
  dayEnd: string;
}): Promise<{ timeline: HeuteTimelineEntry[]; attention: HeuteAttentionItem[] }> {
  const today = opts.day;
  const { dayStart, dayEnd } = opts;

  const [actions, events, tasks] = await Promise.all([
    loadDashboardActionItems(opts.supabase, opts.tenantId, opts.userId).catch(() => []),
    loadTodayEvents(opts, dayStart, dayEnd),
    listTenantTasks(opts.supabase, opts.tenantId, { status: "open_and_overdue", limit: 12 }).catch(
      () => [],
    ),
  ]);

  const attention: HeuteAttentionItem[] = actions.slice(0, 6).map((item) => ({
    id: item.id,
    title: item.labelKey,
    sub: String(item.count),
    href: item.href,
  }));

  const timeline: HeuteTimelineEntry[] = [];
  for (const event of events) {
    timeline.push({
      id: `cal-${event.id}`,
      // Uhrzeit formatiert der Browser in seiner Zeitzone (startsAt/endsAt).
      time: "—",
      startsAt: event.all_day ? null : event.starts_at,
      endsAt: event.all_day ? null : (event.ends_at ?? null),
      kind: "Termin",
      label: event.subject || "—",
      sub: event.location ?? "",
      href: Routes.mail.event(event.id),
      tone: "accent",
    });
  }
  for (const task of tasks) {
    if (!task.dueDate) continue;
    const due = task.dueDate.slice(0, 10);
    if (due > today) continue;
    if (!isActiveTenantTaskStatus(task.status)) continue;
    timeline.push({
      id: `task-${task.id}`,
      time: due < today ? "!" : "—",
      kind: "Aufgabe",
      label: task.title,
      sub: task.linkedEntityLabel ?? "",
      href: Routes.tasks.task(task.id),
      tone: due < today ? "bad" : "warn",
    });
  }
  // Überfällige/heutige Aufgaben zuerst, dann Termine nach Beginn.
  timeline.sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  return { timeline, attention };
});

async function loadTodayEvents(
  opts: { supabase: SupabaseClient; userId: string },
  dayStart: string,
  dayEnd: string,
) {
  const allowed = await hasAnyPermission(opts.supabase, CALENDAR_PERMS).catch(() => false);
  if (!allowed) return [];
  const accounts = await loadMailAccounts(opts.supabase, { purpose: "use", userId: opts.userId }).catch(
    () => [],
  );
  const accountIds = accounts.map((account) => account.id);
  if (accountIds.length === 0) return [];
  const events = await opts.supabase
    .schema("mail")
    .from("calendar_events")
    .select("id, subject, starts_at, ends_at, all_day, location, status")
    .in("account_id", accountIds)
    .gte("starts_at", dayStart)
    .lte("starts_at", dayEnd)
    .neq("status", "cancelled")
    .order("starts_at", { ascending: true })
    .limit(40);
  if (events.error) return [];
  return normalizeAgendaEvents(events.data ?? [], 40);
}
