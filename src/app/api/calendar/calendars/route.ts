import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { calendarColorForKey, isCalendarColor } from "@/lib/mail/calendar-colors";
import { assertPublicCalendarUrl } from "@/lib/mail/ics-url";
import { parseIcsEvents } from "@/lib/mail/ics-parse";

export const dynamic = "force-dynamic";

const ADDABLE = new Set(["local", "ics", "person", "group"]);

type CalendarRow = {
  id: string;
  account_id: string | null;
  name: string;
  color: string;
  kind: string;
  owner_email: string | null;
  ics_url: string | null;
  sync_error: string | null;
  is_default: boolean;
};

export async function GET() {
  const ctx = await getMailApiContext("calendar.read");
  if (isApiError(ctx)) return ctx;

  const { data, error } = await ctx.supabase
    .schema("mail")
    .from("calendars")
    .select("id, account_id, name, color, kind, owner_email, ics_url, sync_error, is_default")
    .order("name", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  const { data: visibility } = await ctx.supabase
    .schema("mail")
    .from("calendar_visibility")
    .select("calendar_id, visible")
    .eq("user_id", ctx.userId);

  const visibleById = new Map(
    (visibility ?? []).map((row) => [row.calendar_id as string, Boolean(row.visible)]),
  );

  const calendars = ((data ?? []) as CalendarRow[]).map((calendar) => ({
    ...calendar,
    visible: visibleById.get(calendar.id) ?? true,
  }));

  return NextResponse.json({ calendars });
}

type CreateBody = {
  kind?: string;
  name?: string;
  color?: string;
  accountId?: string | null;
  icsUrl?: string | null;
  personEmail?: string | null;
  groupId?: string | null;
};

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as CreateBody | null;
  const kind = body?.kind ?? "";
  const name = body?.name?.trim() ?? "";
  if (!ADDABLE.has(kind) || !name) {
    return NextResponse.json({ error: "kind and name required" }, { status: 400 });
  }

  const color = body?.color && isCalendarColor(body.color) ? body.color : calendarColorForKey(name);
  let accountId: string | null = body?.accountId ?? null;
  let ownerEmail: string | null = null;
  let providerCalendarId: string | null = null;
  let icsUrl: string | null = null;

  if (kind === "person" || kind === "group") {
    if (!accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });
  }
  if (kind === "local") accountId = null;
  if (kind === "ics") {
    if (!body?.icsUrl?.trim()) return NextResponse.json({ error: "icsUrl required" }, { status: 400 });
    try {
      icsUrl = (await assertPublicCalendarUrl(body.icsUrl)).toString();
    } catch {
      return NextResponse.json({ error: "invalid_url" }, { status: 400 });
    }
    accountId = null;
  }
  if (kind === "person") {
    ownerEmail = body?.personEmail?.trim().toLowerCase() ?? "";
    if (!ownerEmail.includes("@")) return NextResponse.json({ error: "personEmail required" }, { status: 400 });
  }
  if (kind === "group") {
    const groupId = body?.groupId?.trim() ?? "";
    if (!groupId) return NextResponse.json({ error: "groupId required" }, { status: 400 });
    providerCalendarId = groupId.startsWith("group:") ? groupId : `group:${groupId}`;
  }

  const { data, error } = await ctx.supabase
    .schema("mail")
    .from("calendars")
    .insert({
      tenant_id: ctx.tenantId,
      account_id: accountId,
      created_by: ctx.userId,
      name,
      color,
      kind,
      provider_calendar_id: providerCalendarId,
      owner_email: ownerEmail,
      ics_url: icsUrl,
      is_default: false,
    })
    .select("id")
    .single();
  if (error || !data) return NextResponse.json({ error: error?.message ?? "insert failed" }, { status: 422 });

  if (kind === "ics" && icsUrl) {
    await importIcsEvents(ctx.supabase, ctx.tenantId, data.id as string, icsUrl);
  }

  return NextResponse.json({ id: data.id }, { status: 201 });
}

async function importIcsEvents(
  supabase: SupabaseClient,
  tenantId: string,
  calendarId: string,
  icsUrl: string,
) {
  try {
    const response = await fetch(icsUrl, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
    if (!response.ok) {
      await supabase.schema("mail").from("calendars").update({ sync_error: `ics_http_${response.status}` }).eq("id", calendarId);
      return;
    }
    const events = parseIcsEvents(await response.text()).filter((event) => event.startsAt && event.endsAt);
    for (const event of events) {
      await supabase.schema("mail").from("calendar_events").insert({
        tenant_id: tenantId,
        account_id: null,
        calendar_id: calendarId,
        provider_event_id: event.uid,
        ical_uid: event.uid,
        subject: event.summary,
        body_html: event.description,
        location: event.location,
        starts_at: event.startsAt!.toISOString(),
        ends_at: event.endsAt!.toISOString(),
        all_day: event.allDay,
        status: "confirmed",
      });
    }
    await supabase.schema("mail").from("calendars").update({ sync_error: null, last_synced_at: new Date().toISOString() }).eq("id", calendarId);
  } catch (error) {
    const message = error instanceof Error ? error.message : "ics_failed";
    await supabase.schema("mail").from("calendars").update({ sync_error: message.slice(0, 500) }).eq("id", calendarId);
  }
}
