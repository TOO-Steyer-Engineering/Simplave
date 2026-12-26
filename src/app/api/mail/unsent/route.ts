import { NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadUnsentMessages } from "@/lib/mail/unsent.server";

export const dynamic = "force-dynamic";

/** Ordner „Nicht gesendet“: abgelehnte oder hängende ausgehende Mails. */
export async function GET() {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const messages = await loadUnsentMessages(ctx.supabase);
  return NextResponse.json({ messages });
}
