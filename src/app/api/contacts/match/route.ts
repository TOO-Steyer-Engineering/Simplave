import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

/** CRM-Matching fuer ein Konto anstossen (RPC mail.match_contacts). */
export async function POST(request: NextRequest) {
  const ctx = await getMailApiContext("contacts.write");
  if (isApiError(ctx)) return ctx;

  const body = (await request.json().catch(() => null)) as { accountId?: string } | null;
  if (!body?.accountId) return NextResponse.json({ error: "accountId required" }, { status: 400 });

  const { data, error } = await ctx.supabase
    .schema("mail")
    .rpc("match_contacts", { p_account_id: body.accountId });
  if (error) return NextResponse.json({ error: error.message }, { status: 422 });
  return NextResponse.json({ matched: data ?? 0 });
}
