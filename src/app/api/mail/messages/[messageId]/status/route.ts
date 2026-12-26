import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ messageId: string }> };

/** Versandstand einer ausgehenden Mail: queued, sending, sent, failed (mit Fehlertext des Postfachs). */
export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const { messageId } = await params;
  const { data } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .select("send_status, send_error, send_attempts, sent_at")
    .eq("id", messageId)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  const row = data as { send_status: string | null; send_error: string | null; send_attempts: number | null; sent_at: string | null };
  return NextResponse.json({
    status: row.send_status,
    error: row.send_error,
    attempts: row.send_attempts ?? 0,
    sentAt: row.sent_at,
  });
}
