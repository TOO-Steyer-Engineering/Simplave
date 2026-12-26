import { NextResponse } from "next/server";

import { syncActiveSupportTicketsFromHub } from "@/lib/support/support-tickets.server";

export async function POST() {
  try {
    const synced = await syncActiveSupportTicketsFromHub();
    return NextResponse.json({ synced });
  } catch (e) {
    const message = e instanceof Error ? e.message : "sync_failed";
    if (message === "unauthorized") {
      return NextResponse.json({ error: message }, { status: 401 });
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
