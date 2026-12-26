import { NextResponse } from "next/server";

import { chatUnreadCountAction } from "@/app/(main)/dashboard/chat/actions";

export const dynamic = "force-dynamic";

/**
 * Ungelesene Chats als GET statt Server-Aktion: Server-Aktionen laufen im Router
 * nacheinander und halten Navigationen auf, solange das Polling unterwegs ist.
 */
export async function GET() {
  const result = await chatUnreadCountAction();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
