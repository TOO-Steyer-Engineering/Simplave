import { NextRequest, NextResponse } from "next/server";

import { getMailApiContext, isApiError } from "@/lib/mail/api-helpers";
import { loadThreadMessages } from "@/lib/mail/queries";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ threadId: string }> }) {
  const ctx = await getMailApiContext("read");
  if (isApiError(ctx)) return ctx;
  const { threadId } = await params;
  const messages = await loadThreadMessages(ctx.supabase, threadId);
  return NextResponse.json({ messages });
}
