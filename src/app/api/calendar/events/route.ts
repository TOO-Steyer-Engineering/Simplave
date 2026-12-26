import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { attachCalendarListParents } from "@/lib/mail/calendar-list-parent";
import { resolveStoredOnlineMeetingUrl } from "@/lib/mail/online-meeting-url";
import { filterEventsByHiddenCalendars } from "@/lib/mail/calendar-visibility";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("calendar.read");
  if (isApiError(ctx)) return ctx;

  const sp = request.nextUrl.searchParams;
  let query = ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select(
      "id, account_id, calendar_id, provider_event_id, subject, location, starts_at, ends_at, all_day, organizer_address, status, my_response, reminder_minutes, pending_push, online_meeting_url",
    )
    .neq("status", "cancelled")
    .order("starts_at", { ascending: true })
    .limit(Math.min(Math.max(Number(sp.get("limit") ?? 200), 1), 500));

  if (sp.get("accountId")) query = query.eq("account_id", sp.get("accountId"));
  if (sp.get("from")) query = query.gte("starts_at", sp.get("from"));
  if (sp.get("to")) query = query.lte("starts_at", sp.get("to"));

  const { data: hiddenRows } = await ctx.supabase
    .schema("mail")
    .from("calendar_visibility")
    .select("calendar_id")
    .eq("user_id", ctx.userId)
    .eq("visible", false);
  const hiddenCalendarIds = new Set((hiddenRows ?? []).map((row) => row.calendar_id as string));
  if (hiddenCalendarIds.size > 0) {
    const list = [...hiddenCalendarIds].join(",");
    query = query.or(`calendar_id.is.null,calendar_id.not.in.(${list})`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  const events = filterEventsByHiddenCalendars(data ?? [], hiddenCalendarIds);
  const eventIds = events.map((e) => (e as { id: string }).id);
  let attendeesByEventId: Record<string, Array<{ address: string; name: string | null }>> = {};
  if (eventIds.length > 0) {
    const { data: attendeeRows } = await ctx.supabase
      .schema("mail")
      .from("calendar_attendees")
      .select("event_id, address, name")
      .in("event_id", eventIds);
    for (const row of attendeeRows ?? []) {
      const eventId = row.event_id as string;
      if (!attendeesByEventId[eventId]) attendeesByEventId[eventId] = [];
      attendeesByEventId[eventId].push({
        address: row.address as string,
        name: (row.name as string | null) ?? null,
      });
    }
  }

  const calendarIds = [
    ...new Set(
      events
        .map((event) => (event as { calendar_id?: string | null }).calendar_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const colorByCalendar = new Map<string, string>();
  if (calendarIds.length > 0) {
    const { data: calendarRows } = await ctx.supabase
      .schema("mail")
      .from("calendars")
      .select("id, color")
      .in("id", calendarIds);
    for (const row of calendarRows ?? []) {
      colorByCalendar.set(row.id as string, (row.color as string) || "#107C10");
    }
  }

  let eventsWithAttendees = events.map((event) => {
    const calendarId = (event as { calendar_id?: string | null }).calendar_id ?? null;
    return {
      ...event,
      attendees: attendeesByEventId[(event as { id: string }).id] ?? [],
      color: calendarId ? colorByCalendar.get(calendarId) ?? "#107C10" : "#107C10",
    };
  });

  if (eventIds.length > 0) {
    const { data: linkRows, error: linksError } = await ctx.supabase
      .schema("mail")
      .from("calendar_event_links")
      .select("event_id, entity_type, entity_id, created_at")
      .in("event_id", eventIds)
      .order("created_at", { ascending: true });

    const linksBase = linksError ? [] : (linkRows ?? []);

    let labelByKey = new Map<string, string>();
    if (linksBase.length > 0) {
      const uniquePairs = new Map<string, { entity_type: string; entity_id: string }>();
      for (const link of linksBase) {
        const key = `${link.entity_type}:${link.entity_id}`;
        if (!uniquePairs.has(key)) {
          uniquePairs.set(key, {
            entity_type: link.entity_type as string,
            entity_id: link.entity_id as string,
          });
        }
      }

      const { data: labelRows } = await ctx.supabase.schema("mail").rpc("resolve_link_labels", {
        p_links: [...uniquePairs.values()],
      });
      for (const row of (labelRows as Array<{ entity_type: string; entity_id: string; label: string }> | null) ?? []) {
        if (!row?.label) continue;
        labelByKey.set(`${row.entity_type}:${row.entity_id}`, row.label);
      }
    }

    const linksWithLabels = linksBase.map((link) => ({
      event_id: link.event_id as string,
      entity_type: link.entity_type as string,
      entity_id: link.entity_id as string,
      created_at: link.created_at as string | undefined,
      entity_label: labelByKey.get(`${link.entity_type}:${link.entity_id}`) ?? null,
    }));

    eventsWithAttendees = attachCalendarListParents(eventsWithAttendees, linksWithLabels);
  }

  return NextResponse.json({ events: eventsWithAttendees });
}

type CreateEventBody = {
  accountId?: string;
  calendarId?: string;
  subject: string;
  bodyHtml?: string | null;
  location?: string | null;
  startsAt: string;
  endsAt: string;
  allDay?: boolean;
  reminderMinutes?: number | null;
  attendees?: Array<{ address: string; name?: string | null; optional?: boolean }>;
  sendInvitations?: boolean;
  isOnlineMeeting?: boolean;
  onlineMeetingUrl?: string | null;
  entityLinks?: Array<{ entity_type: string; entity_id: string }>;
};

export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as CreateEventBody | null;
  if (!body?.subject?.trim() || !body.startsAt || !body.endsAt || (!body.accountId && !body.calendarId)) {
    return NextResponse.json({ error: "calendarId or accountId, subject, startsAt, endsAt required" }, { status: 400 });
  }

  let accountId = body.accountId ?? null;
  let calendarId = body.calendarId ?? null;
  let pendingPush: "create" | null = "create";

  if (calendarId) {
    const { data: calendar, error: calendarError } = await ctx.supabase
      .schema("mail")
      .from("calendars")
      .select("id, account_id, kind")
      .eq("id", calendarId)
      .maybeSingle();
    if (calendarError) return NextResponse.json({ error: calendarError.message }, { status: 422 });
    if (!calendar) return NextResponse.json({ error: "calendar not found" }, { status: 404 });
    if (calendar.kind !== "mine" && calendar.kind !== "local") {
      return NextResponse.json({ error: "read_only_calendar" }, { status: 400 });
    }
    accountId = (calendar.account_id as string | null) ?? null;
    if (calendar.kind === "local") pendingPush = null;
  } else if (accountId) {
    const { data: calendar } = await ctx.supabase
      .schema("mail")
      .from("calendars")
      .select("id")
      .eq("account_id", accountId)
      .eq("is_default", true)
      .maybeSingle();
    calendarId = (calendar?.id as string | undefined) ?? null;
  }

  if (accountId) {
    const sendRole = await requireMailAccountSend(ctx.supabase, accountId);
    if (sendRole instanceof NextResponse) return sendRole;
  }

  // pending_push='create' — der calendar.push-Job spiegelt zum Provider
  const { data: event, error } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .insert({
      tenant_id: ctx.tenantId,
      account_id: accountId,
      calendar_id: calendarId,
      subject: body.subject.trim(),
      body_html: body.bodyHtml ?? null,
      location: body.location ?? null,
      starts_at: body.startsAt,
      ends_at: body.endsAt,
      all_day: body.allDay ?? false,
      reminder_minutes: body.reminderMinutes ?? null,
      send_invitations: body.sendInvitations ?? (body.attendees?.length ?? 0) > 0,
      online_meeting_url: resolveStoredOnlineMeetingUrl({
        isOnlineMeeting: Boolean(body.isOnlineMeeting),
        meetingUrl: body.onlineMeetingUrl,
      }),
      pending_push: pendingPush,
    })
    .select("id")
    .single();
  if (error || !event) return NextResponse.json({ error: error?.message ?? "insert failed" }, { status: 422 });

  for (const attendee of body.attendees ?? []) {
    await ctx.supabase.schema("mail").from("calendar_attendees").insert({
      tenant_id: ctx.tenantId,
      event_id: event.id,
      address: attendee.address.toLowerCase(),
      name: attendee.name ?? null,
      role: attendee.optional ? "optional" : "required",
    });
  }
  for (const link of body.entityLinks ?? []) {
    await ctx.supabase.schema("mail").from("calendar_event_links").insert({
      tenant_id: ctx.tenantId,
      event_id: event.id,
      entity_type: link.entity_type,
      entity_id: link.entity_id,
      created_by: ctx.userId,
    });
  }

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "calendar_event_created",
    accountId: accountId,
    payload: { event_id: event.id, subject: body.subject },
  });

  return NextResponse.json({ id: event.id }, { status: 201 });
}
