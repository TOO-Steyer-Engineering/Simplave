import { NextRequest, NextResponse } from "next/server";

import { getRequestAccessContext } from "@/lib/server/request-context";
import { loadHeuteBand } from "@/lib/heute/load-heute-band.server";

export const dynamic = "force-dynamic";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Daten der Heute-Spalte. Der Browser schickt seinen Tag und dessen Grenzen (eigene Zeitzone),
 * damit Termine am richtigen Tag und mit der richtigen Uhrzeit erscheinen.
 */
export async function GET(request: NextRequest) {
  const ctx = await getRequestAccessContext();
  if (!ctx?.tenantId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const day = sp.get("day") ?? "";
  const from = Date.parse(sp.get("from") ?? "");
  const to = Date.parse(sp.get("to") ?? "");
  if (!DAY.test(day) || Number.isNaN(from) || Number.isNaN(to) || to <= from || to - from > 2 * 86_400_000) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const band = await loadHeuteBand({
    supabase: ctx.supabase,
    tenantId: ctx.tenantId,
    userId: ctx.user.id,
    day,
    dayStart: new Date(from).toISOString(),
    dayEnd: new Date(to).toISOString(),
  });
  return NextResponse.json(band, { headers: { "cache-control": "no-store" } });
}
