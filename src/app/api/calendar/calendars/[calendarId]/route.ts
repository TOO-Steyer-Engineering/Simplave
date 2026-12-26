import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { isCalendarColor } from "@/lib/mail/calendar-colors";

export const dynamic = "force-dynamic";

const REMOVABLE = new Set(["local", "ics", "person", "group"]);

type Params = { params: Promise<{ calendarId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;
  const { calendarId } = await params;

  const body = (await request.json().catch(() => null)) as {
    visible?: boolean;
    name?: string;
    color?: string;
  } | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const { data: calendar, error: loadError } = await ctx.supabase
    .schema("mail")
    .from("calendars")
    .select("id, kind")
    .eq("id", calendarId)
    .maybeSingle();
  if (loadError) return NextResponse.json({ error: loadError.message }, { status: 422 });
  if (!calendar) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (typeof body.visible === "boolean") {
    const { error } = await ctx.supabase.schema("mail").from("calendar_visibility").upsert(
      {
        tenant_id: ctx.tenantId,
        user_id: ctx.userId,
        calendar_id: calendarId,
        visible: body.visible,
      },
      { onConflict: "user_id,calendar_id" },
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  }

  const patch: { name?: string; color?: string } = {};
  if ((calendar.kind === "local" || calendar.kind === "mine") && body.name?.trim()) {
    patch.name = body.name.trim();
  }
  if (body.color && isCalendarColor(body.color)) patch.color = body.color;
  if (Object.keys(patch).length > 0) {
    const { error } = await ctx.supabase.schema("mail").from("calendars").update(patch).eq("id", calendarId);
    if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("calendar.write");
  if (isApiError(ctx)) return ctx;
  const { calendarId } = await params;

  const { data: calendar, error: loadError } = await ctx.supabase
    .schema("mail")
    .from("calendars")
    .select("id, kind")
    .eq("id", calendarId)
    .maybeSingle();
  if (loadError) return NextResponse.json({ error: loadError.message }, { status: 422 });
  if (!calendar) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!REMOVABLE.has(calendar.kind as string)) {
    return NextResponse.json({ error: "not removable" }, { status: 400 });
  }

  const { error } = await ctx.supabase.schema("mail").from("calendars").delete().eq("id", calendarId);
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  return NextResponse.json({ ok: true });
}
