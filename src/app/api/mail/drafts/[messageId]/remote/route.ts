import { NextRequest, NextResponse } from "next/server";

import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ messageId: string }> };

/**
 * Entwurf ins Postfach legen: reiht `message.save_draft` für den Mail-Dienst ein. Der Entwurf
 * liegt danach im Ordner „Entwürfe“ des Postfachs (Outlook/Apple Mail am Handy und PC).
 */
export async function POST(_request: NextRequest, { params }: Params) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  const { messageId } = await params;
  const { data: message } = await ctx.supabase
    .schema("mail")
    .from("email_messages")
    .select("account_id")
    .eq("id", messageId)
    .maybeSingle();
  if (!message) return NextResponse.json({ error: "not found" }, { status: 404 });
  const sendRole = await requireMailAccountSend(ctx.supabase, String((message as { account_id: string }).account_id));
  if (sendRole instanceof NextResponse) return sendRole;
  const { data: jobId, error } = await ctx.supabase.schema("mail").rpc("queue_save_draft", { p_message_id: messageId });
  if (error || jobId == null) return NextResponse.json({ error: error?.message ?? "queue failed" }, { status: 422 });
  return NextResponse.json({ jobId: String(jobId) }, { status: 202 });
}

/** Stand des Ablegens: `?jobId=…` → pending | done | failed (mit Fehlertext des Postfachs). */
export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const jobId = request.nextUrl.searchParams.get("jobId") ?? "";
  if (!/^\d+$/.test(jobId)) return NextResponse.json({ error: "jobId required" }, { status: 400 });
  const { data } = await ctx.supabase
    .schema("mail")
    .from("jobs")
    .select("status, last_error, job_type")
    .eq("id", jobId)
    .maybeSingle();
  const row = data as { status: string; last_error: string | null; job_type: string } | null;
  if (!row || row.job_type !== "message.save_draft") return NextResponse.json({ error: "not found" }, { status: 404 });
  const status = row.status === "done" ? "done" : row.status === "failed" || row.status === "dead" ? "failed" : "pending";
  return NextResponse.json({ status, error: row.last_error });
}
