/**
 * A12a — Cron entry: Finance steering A11a email outbox worker (claim + retry + stuck recovery).
 * POST only. Auth: Authorization: Bearer <CRON_SECRET> (in Production Pflicht).
 */

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/database/server";
import { processFinanceSteeringExternalDeliveryOutbox } from "@/lib/finance/finance-steering-a11a-external-delivery";
import { financeSteeringA12aRecordJobHeartbeat } from "@/lib/finance/finance-steering-a12a-job-heartbeat";
import { authorizeCronRequest } from "@/lib/server/cron-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const denied = authorizeCronRequest(request);
  if (denied) return denied;

  try {
    const service = await createServiceRoleClient();
    const limitParam = request.nextUrl.searchParams.get("limit");
    const limit = limitParam ? Math.min(Math.max(parseInt(limitParam, 10) || 25, 1), 200) : 50;
    const result = await processFinanceSteeringExternalDeliveryOutbox({
      service,
      limit,
      recoverStuckProcessing: true,
    });
    await financeSteeringA12aRecordJobHeartbeat({
      service,
      jobKind: "outbox",
      stats: {
        recovered: result.recovered,
        sent: result.sent,
        stubbed: result.stubbed,
        failed: result.failed,
        tallies: result.tallies,
        limit,
      },
    });
    return NextResponse.json({ success: true, ...result, limit });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: "Internal server error", message }, { status: 500 });
  }
}
