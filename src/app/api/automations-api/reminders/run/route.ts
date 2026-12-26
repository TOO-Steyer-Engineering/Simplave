import { NextResponse } from "next/server";
import { requireAutomationApiToken } from "@/lib/automations/api-auth";
import { createServiceRoleClient } from "@/lib/database/server";
import { executeScheduledReminderRunForTenant } from "@/lib/legal/scheduled-run-execution";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Aktion "Mahnlauf starten": stößt den Legal-Runtime-Reminder-Run für einen
 * Mandanten an (respektiert dessen Policy + Cooldown – idempotent).
 *
 * Body: { tenantId: string }
 */
export async function POST(req: Request) {
  const denied = await requireAutomationApiToken(req);
  if (denied) return denied;

  let body: { tenantId?: string };
  try {
    body = (await req.json()) as { tenantId?: string };
  } catch {
    return NextResponse.json(
      { error: "invalid_body", message: "JSON-Body mit tenantId erwartet." },
      { status: 400 },
    );
  }
  const tenantId = body.tenantId?.trim();
  if (!tenantId) {
    return NextResponse.json(
      { error: "missing_tenant", message: "Feld tenantId ist erforderlich." },
      { status: 400 },
    );
  }

  try {
    const supabase = await createServiceRoleClient();
    const result = await executeScheduledReminderRunForTenant(supabase, tenantId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "internal_error", message: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
