import { NextRequest, NextResponse } from "next/server";

import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { discardUnsentMessage } from "@/lib/mail/unsent.server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ messageId: string }> };

/** Nicht gesendete Mail verwerfen: sie geht nie mehr raus. */
export async function POST(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  const { messageId } = await params;
  const { data } = await ctx.supabase.schema("mail").from("email_messages").select("account_id").eq("id", messageId).maybeSingle();
  if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
  const sendRole = await requireMailAccountSend(ctx.supabase, (data as { account_id: string }).account_id);
  if (sendRole instanceof NextResponse) return sendRole;
  const result = await discardUnsentMessage(ctx.supabase, messageId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
