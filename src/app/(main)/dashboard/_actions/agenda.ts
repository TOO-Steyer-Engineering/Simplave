"use server";

import { requireRequestAccessContext } from "@/lib/server/request-context";
import { hasAnyPermission } from "@/lib/permissions/permission-checks";
import { normalizeAgendaEvents, type AgendaEvent } from "@/lib/dashboard/aggregations/agenda";
import { loadMailAccounts } from "@/lib/mail/queries";

export type AgendaResult =
  | { ok: true; events: AgendaEvent[] }
  | { ok: false; error: string };

const CALENDAR_PERMS = ["calendar.read", "calendar.write", "mail.manage"];

export async function getUpcomingAgenda(): Promise<AgendaResult> {
  const ctx = await requireRequestAccessContext("/auth");
  const allowed = await hasAnyPermission(ctx.supabase, CALENDAR_PERMS);
  if (!allowed) return { ok: false, error: "forbidden" };

  const accounts = await loadMailAccounts(ctx.supabase, { purpose: "use", userId: ctx.user.id });
  const accountIds = accounts.map((account) => account.id);
  if (accountIds.length === 0) return { ok: true, events: [] };

  const now = new Date().toISOString();
  const events = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select("id, subject, starts_at, ends_at, all_day, location, status")
    .in("account_id", accountIds)
    .gte("starts_at", now)
    .neq("status", "cancelled")
    .order("starts_at", { ascending: true })
    .limit(8);
  if (events.error) return { ok: false, error: events.error.message };
  return { ok: true, events: normalizeAgendaEvents(events.data ?? []) };
}
