import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { mailServiceSyncNow } from "@/lib/mail/mail-service-client";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ accountId: string }> }) {
  const ctx = await getMailApiContext("write");
  if (isApiError(ctx)) return ctx;
  const { accountId } = await params;

  const { data: account } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id")
    .eq("id", accountId)
    .maybeSingle();
  if (!account) return NextResponse.json({ error: "not found" }, { status: 404 });

  try {
    const result = await mailServiceSyncNow({ tenantId: ctx.tenantId, accountId });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "mail service unavailable" },
      { status: 503 },
    );
  }
}
