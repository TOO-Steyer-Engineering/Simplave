import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";
import { requireMailAccountSend } from "@/lib/mail/account-access.server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ eventId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("calendar.read");
  if (isApiError(ctx)) return ctx;
  const { eventId } = await params;

  const { data: event } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select("*")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return NextResponse.json({ error: "not found" }, { status: 404 });

  const { data: attendees } = await ctx.supabase
    .schema("mail")
    .from("calendar_attendees")
    .select("address, name, role, response")
    .eq("event_id", eventId);

  const { data: rawLinks } = await ctx.supabase
    .schema("mail")
    .from("calendar_event_links")
    .select("id, entity_type, entity_id, created_at")
    .eq("event_id", eventId)
    .order("created_at", { ascending: true });

  const linksBase = (rawLinks ?? []) as Array<{
    id: string;
    entity_type: string;
    entity_id: string;
    created_at: string;
  }>;

  let labelByKey = new Map<string, string>();
  if (linksBase.length > 0) {
    const { data: labelRows } = await ctx.supabase.schema("mail").rpc("resolve_link_labels", {
      p_links: linksBase.map((l) => ({ entity_type: l.entity_type, entity_id: l.entity_id })),
    });
    for (const row of (labelRows as Array<{ entity_type: string; entity_id: string; label: string }> | null) ?? []) {
      if (!row?.label) continue;
      labelByKey.set(`${row.entity_type}:${row.entity_id}`, row.label);
    }
  }

  const links = linksBase.map((l) => ({
    ...l,
    entity_label: labelByKey.get(`${l.entity_type}:${l.entity_id}`) ?? null,
  }));

  // Bautagebuch: Links + direkte appointment_event_id-Verknuepfung
  const linkedEntryIds = links
    .filter((l) => l.entity_type === "project_site_log_entry")
    .map((l) => l.entity_id);
  const { data: byAppointment } = await ctx.supabase
    .from("project_site_log_entries")
    .select("id, occurred_at, events, category, project_id")
    .eq("appointment_event_id", eventId);
  const byId =
    linkedEntryIds.length > 0
      ? (
          await ctx.supabase
            .from("project_site_log_entries")
            .select("id, occurred_at, events, category, project_id")
            .in("id", linkedEntryIds)
        ).data
      : [];
  type LinkedSiteLogRow = {
    id: string;
    occurred_at: string;
    events: string | null;
    category: string;
    project_id: string;
  };
  const siteLogById = new Map<string, LinkedSiteLogRow>();
  for (const row of [...(byAppointment ?? []), ...(byId ?? [])]) {
    siteLogById.set(row.id, row as LinkedSiteLogRow);
  }
  const linkedSiteLogEntries = [...siteLogById.values()].sort((a, b) =>
    a.occurred_at < b.occurred_at ? 1 : -1,
  );

  return NextResponse.json({
    event,
    attendees: attendees ?? [],
    links,
    linkedSiteLogEntries,
  });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;
  const { eventId } = await params;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const { data: event } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select("id, account_id")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (event.account_id) {
    const sendRole = await requireMailAccountSend(ctx.supabase, event.account_id as string);
    if (sendRole instanceof NextResponse) return sendRole;
  }

  const update: Record<string, unknown> = event.account_id ? { pending_push: "update" } : {};
  const fields: Record<string, string> = {
    subject: "subject",
    bodyHtml: "body_html",
    location: "location",
    startsAt: "starts_at",
    endsAt: "ends_at",
    allDay: "all_day",
    reminderMinutes: "reminder_minutes",
  };
  for (const [key, column] of Object.entries(fields)) {
    if (key in body) update[column] = body[key] ?? null;
  }

  const { error } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .update(update)
    .eq("id", eventId)
    .is("pending_push", null);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  // Falls pending_push bereits gesetzt war (create), Felder trotzdem aktualisieren
  await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .update({ ...update, pending_push: undefined })
    .eq("id", eventId)
    .eq("pending_push", "create");

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "calendar_event_updated",
    payload: { event_id: eventId },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;
  const { eventId } = await params;

  const { data: event } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select("id, account_id, provider_event_id")
    .eq("id", eventId)
    .maybeSingle();
  if (!event) return NextResponse.json({ error: "not found" }, { status: 404 });
  const sendRole = await requireMailAccountSend(ctx.supabase, event.account_id as string);
  if (sendRole instanceof NextResponse) return sendRole;

  if (event.provider_event_id) {
    // Provider-Kopie existiert: Loeschen dem Push-Job ueberlassen
    const { error } = await ctx.supabase
      .schema("mail")
      .from("calendar_events")
      .update({ pending_push: "delete" })
      .eq("id", eventId);
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  } else {
    const { error } = await ctx.supabase
      .schema("mail")
      .from("calendar_events")
      .delete()
      .eq("id", eventId);
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  }

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "calendar_event_deleted",
    payload: { event_id: eventId },
  });

  return NextResponse.json({ ok: true });
}
