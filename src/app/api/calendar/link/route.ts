import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

const ALLOWED_CALENDAR_LINK_TYPES = new Set([
  "project",
  "customer",
  "supplier",
  "lead",
  "task",
  "ticket",
  "project_site_log_entry",
]);

/**
 * Verknuepft einen Kalender-Termin mit einer Entitaet (Projekt, Bautagebuch, …).
 * Einfacher als Mail-RPCs: direkter Insert in mail.calendar_event_links.
 */
export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    eventId?: string;
    entityType?: string;
    entityId?: string;
  } | null;

  if (!body?.eventId || !body.entityType || !body.entityId) {
    return NextResponse.json({ error: "eventId, entityType, entityId required" }, { status: 400 });
  }
  if (!ALLOWED_CALENDAR_LINK_TYPES.has(body.entityType)) {
    return NextResponse.json({ error: "unsupported_entity_type" }, { status: 400 });
  }

  const { data: event } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .select("id")
    .eq("id", body.eventId)
    .maybeSingle();
  if (!event) return NextResponse.json({ error: "event_not_found" }, { status: 404 });

  const { data: target } = await ctx.supabase
    .schema("mail")
    .from("entity_link_targets")
    .select("entity_type")
    .eq("entity_type", body.entityType)
    .maybeSingle();
  if (!target) return NextResponse.json({ error: "unknown_entity_type" }, { status: 400 });

  const { data: link, error } = await ctx.supabase
    .schema("mail")
    .from("calendar_event_links")
    .insert({
      tenant_id: ctx.tenantId,
      event_id: body.eventId,
      entity_type: body.entityType,
      entity_id: body.entityId,
      created_by: ctx.userId,
    })
    .select("id, entity_type, entity_id, created_at")
    .maybeSingle();

  if (error) {
    // Bereits verknuepft → idempotent OK
    if (error.code === "23505") {
      return NextResponse.json({ ok: true, alreadyLinked: true });
    }
    return NextResponse.json({ error: error.message }, { status: 422 });
  }

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "calendar_event_linked",
    payload: {
      event_id: body.eventId,
      entity_type: body.entityType,
      entity_id: body.entityId,
    },
  });

  return NextResponse.json({ ok: true, link });
}

export async function DELETE(request: NextRequest) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    eventId?: string;
    linkId?: string;
  } | null;

  if (!body?.eventId || !body.linkId) {
    return NextResponse.json({ error: "eventId and linkId required" }, { status: 400 });
  }

  const { error } = await ctx.supabase
    .schema("mail")
    .from("calendar_event_links")
    .delete()
    .eq("id", body.linkId)
    .eq("event_id", body.eventId);

  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: "calendar_event_unlinked",
    payload: { event_id: body.eventId, link_id: body.linkId },
  });

  return NextResponse.json({ ok: true });
}
