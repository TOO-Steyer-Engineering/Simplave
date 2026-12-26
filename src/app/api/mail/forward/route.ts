import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { buildReplyPrefill } from "@/lib/mail/send";

export const dynamic = "force-dynamic";

/** Weiterleiten-Vorbelegung; Versand ueber POST /api/mail/send. */
export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as { messageId?: string } | null;
  if (!body?.messageId) return NextResponse.json({ error: "messageId required" }, { status: 400 });

  const prefill = await buildReplyPrefill(ctx.supabase, body.messageId, "forward");
  if (!prefill) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ ...prefill, to: [], cc: [] });
}
