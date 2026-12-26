import { NextRequest, NextResponse } from "next/server";

import { requireMailAccountSend } from "@/lib/mail/account-access.server";
import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import type { MailAccount } from "@/lib/mail/types";
import { renderSignatureForAccount, renderSignatureForUser } from "@/lib/mail/signature-data.server";

export const dynamic = "force-dynamic";

function isMailboxKind(kind: string): kind is MailAccount["kind"] {
  return kind === "personal" || kind === "team" || kind === "shared";
}

/** Gerenderte Signatur des angemeldeten Benutzers für den Composer. */
export async function GET(request: NextRequest) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const accountId = request.nextUrl.searchParams.get("accountId")?.trim() ?? "";
  if (!accountId) {
    const result = await renderSignatureForUser(ctx.supabase, ctx.tenantId, ctx.userId);
    return NextResponse.json(result);
  }

  const role = await requireMailAccountSend(ctx.supabase, accountId);
  if (role instanceof NextResponse) return role;

  const { data: account } = await ctx.supabase
    .schema("mail")
    .from("email_accounts")
    .select("id, kind, display_name, email_address, signature_html, created_by")
    .eq("id", accountId)
    .maybeSingle();
  if (!account || !isMailboxKind(account.kind)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const result = await renderSignatureForAccount(ctx.supabase, ctx.tenantId, ctx.userId, {
    ...account,
    use_role: role,
  });
  return NextResponse.json(result);
}
