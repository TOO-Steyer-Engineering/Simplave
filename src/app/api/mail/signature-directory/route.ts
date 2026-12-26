import { NextResponse } from "next/server";

import { canManageMailAccounts, getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadMailboxSignatureDirectory } from "@/lib/mail/signature-data.server";

export const dynamic = "force-dynamic";

/** Verzeichnis der Postfach-Signaturen für die Signatur-Seite. */
export async function GET() {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;

  const canManage = await canManageMailAccounts(ctx.supabase);
  const items = await loadMailboxSignatureDirectory(
    ctx.supabase,
    ctx.tenantId,
    ctx.userId,
    canManage,
  );

  return NextResponse.json({ items });
}
