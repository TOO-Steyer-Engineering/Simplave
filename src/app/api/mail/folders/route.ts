import { NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadMailFolders } from "@/lib/mail/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const folders = await loadMailFolders(ctx.supabase);
  return NextResponse.json({ folders });
}
