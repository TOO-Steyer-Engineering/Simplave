/**
 * P2.5: Legal Runtime Scheduled Reminder Trigger
 * Spec: P2.5 Scheduled Execution für Legal Runtime
 *
 * POST only. Auth: Authorization: Bearer <CRON_SECRET> (in Production Pflicht).
 */

import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/database/server";
import {
  getTenantsForScheduledExecution,
  executeScheduledReminderRunForTenant,
} from "@/lib/legal/scheduled-run-execution";
import { authorizeCronRequest } from "@/lib/server/cron-auth";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const denied = authorizeCronRequest(request);
  if (denied) return denied;

  try {
    const supabase = await createServiceRoleClient();
    const tenantIds = await getTenantsForScheduledExecution(supabase);

    const results: Array<{
      tenantId: string;
      status: "completed" | "skipped" | "failed";
      remindersCreated: number;
      error?: string;
    }> = [];

    for (const tenantId of tenantIds) {
      const result = await executeScheduledReminderRunForTenant(
        supabase,
        tenantId
      );
      results.push({
        tenantId: result.tenantId,
        status: result.status,
        remindersCreated: result.remindersCreated,
        ...(result.error && { error: result.error }),
      });
    }

    const totalRemindersCreated = results.reduce(
      (sum, r) => sum + r.remindersCreated,
      0
    );

    return NextResponse.json({
      success: true,
      tenantsProcessed: results.length,
      totalRemindersCreated,
      results,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "Internal server error", message },
      { status: 500 }
    );
  }
}
