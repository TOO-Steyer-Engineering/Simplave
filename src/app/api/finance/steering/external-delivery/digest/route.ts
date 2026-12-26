/**
 * A12a — Cron entry: Finance steering digest email delivery from A11a ledger (dedupe via send_log).
 * POST only. Auth: Authorization: Bearer <CRON_SECRET> (in Production Pflicht).
 */

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/database/server";
import { processFinanceSteeringA12aDigestDelivery } from "@/lib/finance/finance-steering-a12a-digest-delivery";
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
    const result = await processFinanceSteeringA12aDigestDelivery({
      service,
      limit,
      tenantId: null,
      recoverClaims: true,
    });
    await financeSteeringA12aRecordJobHeartbeat({
      service,
      jobKind: "digest",
      stats: {
        sent: result.sent,
        skipped: result.skipped,
        failed: result.failed,
        released: result.released,
        claimsRecovered: result.claimsRecovered,
        limit,
      },
    });
    return NextResponse.json({ success: true, ...result, limit });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: "Internal server error", message }, { status: 500 });
  }
}
