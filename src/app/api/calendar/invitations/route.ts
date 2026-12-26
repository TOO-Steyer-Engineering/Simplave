import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError, writeMailAuditEvent } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

/**
 * Einladung annehmen/ablehnen. Lokale Antwort wird sofort gesetzt;
 * die Provider-Antwort (EWS Accept/Decline-Response) uebernimmt der
 * calendar.push-Job (pending_push='update' + my_response).
 */
export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as {
    eventId?: string;
    response?: "accepted" | "declined" | "tentative";
  } | null;
  if (!body?.eventId || !body.response) {
    return NextResponse.json({ error: "eventId and response required" }, { status: 400 });
  }

  const { error } = await ctx.supabase
    .schema("mail")
    .from("calendar_events")
    .update({ my_response: body.response, pending_push: "update" })
    .eq("id", body.eventId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });

  await writeMailAuditEvent(ctx.supabase, {
    tenantId: ctx.tenantId,
    userId: ctx.userId,
    eventType: body.response === "declined" ? "appointment_declined" : "appointment_accepted",
    payload: { event_id: body.eventId, response: body.response },
  });

  return NextResponse.json({ ok: true });
}
