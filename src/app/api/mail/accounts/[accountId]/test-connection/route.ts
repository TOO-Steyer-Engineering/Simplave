import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { mailServiceTestConnection } from "@/lib/mail/mail-service-client";

export const dynamic = "force-dynamic";

export async function POST(_request: NextRequest, { params }: { params: Promise<{ accountId: string }> }) {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;
  const { accountId } = await params;

  // Konto muss zum Tenant gehoeren (RLS-checked read)
  const { data: account } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id")
    .eq("id", accountId)
    .maybeSingle();
  if (!account) return NextResponse.json({ error: "not found" }, { status: 404 });

  const result = await mailServiceTestConnection({ tenantId: ctx.tenantId, accountId });
  return NextResponse.json(result, { status: result.ok ? 200 : 422 });
}
