import { NextResponse } from "next/server";

import { claimMailAccountsForCurrentUser } from "@/lib/mail/account-access.server";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";

export const dynamic = "force-dynamic";

/** Admin holt sich Use-Zugriff auf bestehende Postfächer ohne Zuordnung (Cutover). */
export async function POST() {
  const ctx = await getMailApiContext("manage");
  if (isApiError(ctx)) return ctx;
  const claimed = await claimMailAccountsForCurrentUser(ctx.supabase, ctx.tenantId, ctx.userId);
  return NextResponse.json({ claimed });
}
