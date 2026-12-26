/**
 * Cron entry: Vorgenerierung von KI-Entwuerfen (Status 'pending').
 * POST only. Auth: Authorization: Bearer <CRON_SECRET> (in Production Pflicht).
 *
 * Es erfolgt kein Aussenversand — nur Entwuerfe fuer die spaetere menschliche Pruefung.
 */

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/database/server";
import { pregenerateAiDrafts } from "@/lib/ai/ai-pregeneration";
import { authorizeCronRequest } from "@/lib/server/cron-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const denied = authorizeCronRequest(request);
  if (denied) return denied;

  try {
    const service = await createServiceRoleClient();
    const maxParam = request.nextUrl.searchParams.get("maxDunningCustomers");
    const maxDunningCustomersPerTenant = maxParam
      ? Math.min(Math.max(parseInt(maxParam, 10) || 0, 0), 50)
      : 5;
    const stats = await pregenerateAiDrafts({ service, maxDunningCustomersPerTenant });
    return NextResponse.json({ success: true, ...stats });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: "Internal server error", message }, { status: 500 });
  }
}
