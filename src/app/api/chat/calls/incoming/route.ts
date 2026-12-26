import { NextResponse } from "next/server";

import { incomingChatCallsAction } from "@/app/(main)/dashboard/chat/actions";

export const dynamic = "force-dynamic";

/** Eingehende Anrufe für das Polling (POST, weil abgelaufene Klingelanrufe beendet werden). */
export async function POST() {
  const result = await incomingChatCallsAction();
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
